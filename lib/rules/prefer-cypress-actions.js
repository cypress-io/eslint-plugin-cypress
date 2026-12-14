'use strict'

const { isRootCypress } = require('../utils/is-root-cypress')

/** @type {Record<string, string>} */
const EVENT_ACTIONS = {
  click: 'click',
  dblclick: 'dblclick',
  contextmenu: 'rightclick',
}

const KEY_EVENTS = new Set(['keydown', 'keyup', 'keypress'])

/** `cy.press()` sends text, and so fires `keypress`, only for the space bar. */
const KEYPRESS_KEYS = new Set([' '])

/** Options for the command, not the event. The click actions accept them too. */
const COMMAND_OPTIONS = new Set([
  'animationDistanceThreshold',
  'force',
  'log',
  'scrollBehavior',
  'timeout',
  'waitForAnimations',
])

/** Of those, the only ones `cy.press()` accepts. */
const PRESS_OPTIONS = new Set(['log', 'timeout'])

/**
 * Keyed by `KeyboardEvent.key`, which for the space bar is ' ', not 'Space'.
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

/** `cy.press()` sends keys to the browser, not to an element. */
const PRESS_SUBJECTS = new Set(['document', 'window'])

/**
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
 * @param {import('estree').ObjectExpression} node
 * @returns {Map<string, import('estree').Property> | undefined} undefined if a key can't be read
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
 * The shapes the actions accept: none, a position, or x and y.
 *
 * @param {import('estree').Node[]} positional
 */
const isValidPositional = (positional) =>
  positional.length === 0
  || (positional.length === 1 && getStaticString(positional[0]) !== undefined)
  || (positional.length === 2 && positional.every(isNumberLiteral))

/**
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

const ELEMENT_QUERIES = new Set([
  'children',
  'closest',
  'contains',
  'eq',
  'filter',
  'find',
  'first',
  'focused',
  'get',
  'last',
  'next',
  'nextAll',
  'nextUntil',
  'not',
  'parent',
  'parents',
  'parentsUntil',
  'prev',
  'prevAll',
  'prevUntil',
  'root',
  'siblings',
])

const PASS_THROUGH_COMMANDS = new Set(['and', 'as', 'should'])

/**
 * @param {import('estree').Node} node
 * @returns {string | undefined}
 */
const getCommandName = (node) =>
  node.type === 'CallExpression'
  && node.callee.type === 'MemberExpression'
  && !node.callee.computed
  && node.callee.property.type === 'Identifier'
    ? node.callee.property.name
    : undefined

/**
 * @param {import('estree').Node | undefined} node
 */
const isAlias = (node) => {
  if (!node) return false
  if (node.type === 'TemplateLiteral') return node.quasis[0].value.cooked?.startsWith('@') ?? false
  if (node.type === 'BinaryExpression' && node.operator === '+') return isAlias(node.left)
  return getStaticString(node)?.startsWith('@') ?? false
}

/**
 * The click actions throw on a subject that isn't an element, so only trust
 * element queries and `cy.wrap($name)`, the jQuery naming convention.
 *
 * @param {import('estree').CallExpression} node the `.trigger()` call
 */
const hasElementSubject = (node) => {
  let subjectCall = node.callee.object
  while (PASS_THROUGH_COMMANDS.has(getCommandName(subjectCall))) {
    subjectCall = subjectCall.callee.object
  }
  const command = getCommandName(subjectCall)
  // An alias can hold the window, the document or any other value.
  if (command === 'get' && isAlias(subjectCall.arguments[0])) {
    return false
  }
  if (ELEMENT_QUERIES.has(command)) return true
  if (command !== 'wrap') return false

  const [wrapped] = subjectCall.arguments
  return subjectCall.callee.object.type === 'Identifier'
    && subjectCall.callee.object.name === 'cy'
    && wrapped?.type === 'Identifier'
    && wrapped.name.startsWith('$')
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

        const last = rest.at(-1)
        const optionsNode = last && last.type === 'ObjectExpression' ? last : undefined
        const positional = optionsNode ? rest.slice(0, -1) : rest
        if (!isValidPositional(positional)) {
          // An options variable, or a shape the actions reject.
          return
        }

        const properties = optionsNode ? getProperties(optionsNode) : new Map()
        if (!properties) return

        if (Object.hasOwn(EVENT_ACTIONS, event)) {
          reportAction(node, event, properties)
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
     */
    function reportAction(node, event, properties) {
      if (![...properties.keys()].every((name) => COMMAND_OPTIONS.has(name))) return
      if (!hasElementSubject(node)) return

      const action = EVENT_ACTIONS[event]

      // Edit in place so comments and formatting survive.
      const eventArg = node.arguments[0]
      const callOpen = sourceCode.getTokenAfter(node.callee, { filter: (token) => token.value === '(' })
      let before = sourceCode.getTokenBefore(eventArg)
      let after = sourceCode.getTokenAfter(eventArg)
      let removeStart = eventArg.range[0]
      let removeEnd = eventArg.range[1]
      // Take in any parentheses around the event name.
      while (before !== callOpen && before.value === '(' && after.value === ')') {
        removeStart = before.range[0]
        removeEnd = after.range[1]
        before = sourceCode.getTokenBefore(before)
        after = sourceCode.getTokenAfter(after)
      }
      if (after.value === ',') {
        removeEnd = sourceCode.getTokenAfter(after, { includeComments: true }).range[0]
      }

      context.report({
        node: node.callee.property,
        messageId: 'preferAction',
        data: { action, event },
        suggest: [
          {
            messageId: 'suggestAction',
            data: { action },
            fix: (fixer) => [
              fixer.replaceText(node.callee.property, action),
              fixer.removeRange([removeStart, removeEnd]),
            ],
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

      const keyProperty = properties.get('key')
      if (!keyProperty) return
      const otherNames = [...properties.keys()].filter((name) => name !== 'key')
      if (!otherNames.every((name) => COMMAND_OPTIONS.has(name))) return

      const keyValue = getStaticString(keyProperty.value)
      if (keyValue === undefined || !Object.hasOwn(PRESS_KEYS, keyValue)) return
      if (event === 'keypress' && !KEYPRESS_KEYS.has(keyValue)) return

      const key = `Cypress.Keyboard.Keys.${PRESS_KEYS[keyValue]}`

      // cy.press() has no actionability checks, so drop those options.
      const pressOptions = otherNames
        .filter((name) => PRESS_OPTIONS.has(name))
        .map((name) => sourceCode.getText(properties.get(name)))
      const pressArgs = pressOptions.length > 0
        ? `${key}, { ${pressOptions.join(', ')} }`
        : key

      // The fix replaces the whole chain: don't drop comments or subject options.
      const canSuggest = node.parent.type === 'ExpressionStatement'
        && node.callee.object.arguments.length === 0
        && sourceCode.getCommentsInside(node).length === 0

      context.report({
        node: node.callee.property,
        messageId: 'preferPress',
        data: { key, event, subject },
        suggest: canSuggest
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
