'use strict'

const { isRootCypress } = require('../utils/is-root-cypress')

/**
 * Events with a Cypress action that fires them the way a user's input does.
 *
 * @type {Record<string, string>}
 */
const EVENT_ACTIONS = {
  click: 'click',
  dblclick: 'dblclick',
  contextmenu: 'rightclick',
}

const KEY_EVENTS = new Set(['keydown', 'keyup', 'keypress'])

/**
 * Browsers fire `keypress` only for keys that produce a character, so of the
 * keys `cy.press()` supports, only these send a `keypress` event.
 */
const KEYPRESS_KEYS = new Set(['Enter', ' '])

/**
 * `.trigger()` options that control the command, not the event. They are also
 * accepted by `.click()`, `.dblclick()` and `.rightclick()`.
 */
const COMMAND_OPTIONS = new Set([
  'animationDistanceThreshold',
  'force',
  'log',
  'scrollBehavior',
  'timeout',
  'waitForAnimations',
])

/** The command options that `cy.press()` accepts. */
const PRESS_OPTIONS = new Set(['log', 'timeout'])

/**
 * `KeyboardEvent.key` values mapped to the `Cypress.Keyboard.Keys` member
 * that `cy.press()` supports for them (see `Keyboard.Keys` in Cypress's types).
 * The space bar's `key` value is a single space, while `Keys.SPACE` is 'Space'.
 *
 * @type {Record<string, string>}
 */
const PRESS_KEYS = {
  'ArrowDown': 'DOWN',
  'ArrowLeft': 'LEFT',
  'ArrowRight': 'RIGHT',
  'ArrowUp': 'UP',
  'End': 'END',
  'Home': 'HOME',
  'PageDown': 'PAGEDOWN',
  'PageUp': 'PAGEUP',
  'Enter': 'ENTER',
  'Tab': 'TAB',
  'Backspace': 'BACKSPACE',
  ' ': 'SPACE',
  'Delete': 'DELETE',
  'Insert': 'INSERT',
  'Escape': 'ESC',
}

/** Subjects that `cy.press()` can stand in for: it sends keys to the browser. */
const PRESS_SUBJECTS = new Set(['document', 'window'])

/**
 * The value of a string literal or of a template literal without expressions.
 *
 * @param {import('estree').Node | undefined} node
 * @returns {string | undefined}
 */
const getStaticString = (node) => {
  if (!node) return undefined
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked
  }
  return undefined
}

/**
 * @param {import('estree').Property['key']} key
 * @param {boolean} computed
 * @returns {string | undefined}
 */
const getKeyName = (key, computed) => {
  if (!computed && key.type === 'Identifier') return key.name
  return getStaticString(key)
}

/**
 * The properties of an options object literal by name, or `undefined` when
 * the object has spread elements or keys that can't be read statically.
 *
 * @param {import('estree').ObjectExpression} node
 * @returns {Map<string, import('estree').Property> | undefined}
 */
const getProperties = (node) => {
  const properties = new Map()
  for (const property of node.properties) {
    if (property.type !== 'Property' || property.kind !== 'init') return undefined
    const name = getKeyName(property.key, property.computed)
    if (name === undefined) return undefined
    properties.set(name, property)
  }
  return properties
}

/**
 * @param {import('estree').Node} node
 */
const isNumberLiteral = (node) =>
  (node.type === 'Literal' && typeof node.value === 'number')
  || (node.type === 'UnaryExpression' && node.operator === '-'
    && node.argument.type === 'Literal' && typeof node.argument.value === 'number')

/**
 * Whether the arguments between the event name and the options object are a
 * shape the actions accept: none, a position string, or x and y numbers.
 *
 * @param {import('estree').Node[]} positional
 */
const isValidPositional = (positional) =>
  positional.length === 0
  || (positional.length === 1 && getStaticString(positional[0]) !== undefined)
  || (positional.length === 2 && positional.every(isNumberLiteral))

/**
 * 'document' or 'window' when the trigger is chained directly off
 * `cy.document()` or `cy.window()`, otherwise `undefined`.
 *
 * @param {import('estree').CallExpression} node the `.trigger()` call
 * @returns {string | undefined}
 */
const getPressSubject = (node) => {
  const subjectCall = node.callee.object
  if (
    subjectCall.type === 'CallExpression'
    && subjectCall.callee.type === 'MemberExpression'
    && !subjectCall.callee.computed
    && subjectCall.callee.object.type === 'Identifier'
    && subjectCall.callee.object.name === 'cy'
    && subjectCall.callee.property.type === 'Identifier'
    && PRESS_SUBJECTS.has(subjectCall.callee.property.name)
  ) {
    return subjectCall.callee.property.name
  }
  return undefined
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'enforce Cypress actions instead of `.trigger()` for the events they fire',
      recommended: false,
      url: 'https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/prefer-cypress-actions.md',
    },
    hasSuggestions: true,
    schema: [],
    messages: {
      preferAction:
        'Use `.{{action}}()` instead of `.trigger(\'{{event}}\')`. It fires the events a user\'s input does, after actionability checks.',
      preferPress:
        'Use `cy.press({{key}})` instead of triggering `{{event}}` on the {{subject}}.',
      suggestAction: 'Replace with `.{{action}}()`.',
      suggestPress: 'Replace with `cy.press({{key}})`.',
    },
  },

  create(context) {
    const { sourceCode } = context

    return {
      CallExpression(node) {
        const { callee } = node
        if (
          callee.type !== 'MemberExpression'
          || callee.computed
          || callee.property.type !== 'Identifier'
          || callee.property.name !== 'trigger'
          || !isRootCypress(node, context)
        ) {
          return
        }

        const [eventArg, ...rest] = node.arguments
        const event = getStaticString(eventArg)
        if (event === undefined) return

        // Split the remaining arguments into positional ones and the options object.
        const last = rest.at(-1)
        const optionsNode = last && last.type === 'ObjectExpression' ? last : undefined
        const positional = optionsNode ? rest.slice(0, -1) : rest
        if (!isValidPositional(positional)) {
          // Unknown arguments: an options variable, a spread, or an unexpected shape.
          return
        }

        const properties = optionsNode ? getProperties(optionsNode) : new Map()
        if (!properties) return

        if (Object.hasOwn(EVENT_ACTIONS, event)) {
          reportAction(node, event, properties, positional, optionsNode)
        }
        else if (KEY_EVENTS.has(event)) {
          reportPress(node, event, properties, positional)
        }
      },
    }

    /**
     * @param {import('estree').CallExpression} node
     * @param {string} event
     * @param {Map<string, import('estree').Property>} properties
     * @param {import('estree').Node[]} positional
     * @param {import('estree').ObjectExpression | undefined} optionsNode
     */
    function reportAction(node, event, properties, positional, optionsNode) {
      if (![...properties.keys()].every((name) => COMMAND_OPTIONS.has(name))) return
      // The actions need a DOM element subject, not the document or window.
      if (getPressSubject(node)) return

      const action = EVENT_ACTIONS[event]
      const args = [...positional, ...(optionsNode ? [optionsNode] : [])]
        .map((arg) => sourceCode.getText(arg))
        .join(', ')

      context.report({
        node: node.callee.property,
        messageId: 'preferAction',
        data: { action, event },
        suggest: [
          {
            messageId: 'suggestAction',
            data: { action },
            fix: (fixer) => fixer.replaceTextRange(
              [node.callee.property.range[0], node.range[1]],
              `${action}(${args})`,
            ),
          },
        ],
      })
    }

    /**
     * @param {import('estree').CallExpression} node
     * @param {string} event
     * @param {Map<string, import('estree').Property>} properties
     * @param {import('estree').Node[]} positional
     */
    function reportPress(node, event, properties, positional) {
      const subject = getPressSubject(node)
      if (positional.length > 0 || !subject) return

      // Exactly one event property, `key`; the rest must be command options.
      const keyProperty = properties.get('key')
      if (!keyProperty) return
      const otherNames = [...properties.keys()].filter((name) => name !== 'key')
      if (!otherNames.every((name) => COMMAND_OPTIONS.has(name))) return

      const keyValue = getStaticString(keyProperty.value)
      if (keyValue === undefined || !Object.hasOwn(PRESS_KEYS, keyValue)) return
      if (event === 'keypress' && !KEYPRESS_KEYS.has(keyValue)) return

      const key = `Cypress.Keyboard.Keys.${PRESS_KEYS[keyValue]}`

      // Keep the options cy.press() accepts; the actionability options don't apply to it.
      const pressOptions = otherNames
        .filter((name) => PRESS_OPTIONS.has(name))
        .map((name) => sourceCode.getText(properties.get(name)))
      const pressArgs = pressOptions.length > 0
        ? `${key}, { ${pressOptions.join(', ')} }`
        : key

      const isEndOfChain = node.parent.type === 'ExpressionStatement'

      context.report({
        node: node.callee.property,
        messageId: 'preferPress',
        data: { key, event, subject },
        suggest: isEndOfChain
          ? [
            {
              messageId: 'suggestPress',
              data: { key },
              fix: (fixer) => fixer.replaceText(node, `cy.press(${pressArgs})`),
            },
          ]
          : [],
      })
    }
  },
}
