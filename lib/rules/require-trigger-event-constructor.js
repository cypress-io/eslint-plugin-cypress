'use strict'

const { isRootCypress } = require('../utils/is-root-cypress')

/**
 * `.trigger()` options that configure the command itself rather than the event.
 * See https://docs.cypress.io/api/commands/trigger#Arguments
 */
const COMMAND_OPTIONS = new Set([
  'animationDistanceThreshold',
  'eventConstructor',
  'force',
  'log',
  'scrollBehavior',
  'timeout',
  'waitForAnimations',
])

/**
 * `.trigger()` options that a plain `Event` also accepts in its constructor.
 * They count as event properties unless `ignoreEventInitKeys` is set.
 */
const EVENT_INIT_KEYS = new Set(['bubbles', 'cancelable', 'composed'])

const EVENT_CONSTRUCTORS = [
  [/^(click|dblclick|contextmenu|mouse\w+)$/, 'MouseEvent'],
  [/^key(down|up|press)$/, 'KeyboardEvent'],
  [/^(drag\w*|drop)$/, 'DragEvent'],
  [/^(pointer\w+|gotpointercapture|lostpointercapture)$/, 'PointerEvent'],
  [/^wheel$/, 'WheelEvent'],
  [/^(focus|blur|focusin|focusout)$/, 'FocusEvent'],
  [/^(input|beforeinput)$/, 'InputEvent'],
  [/^composition(start|update|end)$/, 'CompositionEvent'],
]

/**
 * Touch events are left to the default `Event`: the `TouchEvent` constructor
 * needs real `Touch` objects rather than `{ clientX, clientY }`, and Firefox
 * desktop doesn't have it. The Cypress docs pass plain objects to `Event`.
 */
const DEFAULT_EVENT_ONLY = /^touch\w+$/

const UNKNOWN = null

// guards against `const a = { ...b }; const b = { ...a }`
const MAX_SPREAD_DEPTH = 10

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'require `eventConstructor` when `.trigger()` passes event properties',
      category: 'Possible Errors',
      recommended: false,
      url: 'https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/require-trigger-event-constructor.md',
    },
    hasSuggestions: true,
    schema: [
      {
        type: 'object',
        properties: {
          ignoreEventInitKeys: {
            type: 'boolean',
            description: 'Allow `bubbles`, `cancelable`, and `composed` without `eventConstructor`, since a plain `Event` accepts them.',
            default: false,
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ ignoreEventInitKeys: false }],
    messages: {
      missingEventConstructor:
        '`.trigger()` passes event properties ({{keys}}) without `eventConstructor`, so they are attached to a plain `Event`. Pass the matching `eventConstructor`.',
      addEventConstructor: 'Add `eventConstructor: \'{{eventConstructor}}\'`.',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    const { ignoreEventInitKeys } = context.options[0] || {}

    function getScope(node) {
      return sourceCode.getScope ? sourceCode.getScope(node) : context.getScope()
    }

    function findVariable(scope, name) {
      for (let current = scope; current; current = current.upper) {
        const variable = current.set.get(name)

        if (variable) return variable
      }

      return null
    }

    function getPropertyName(property) {
      if (property.computed) return UNKNOWN
      if (property.key.type === 'Identifier') return property.key.name
      if (property.key.type === 'Literal') return String(property.key.value)

      return UNKNOWN
    }

    // `obj.key = value` after the declaration makes the object's keys unknowable
    function isMutated(variable) {
      return variable.references.some(({ identifier }) => {
        const { parent } = identifier

        return parent.type === 'MemberExpression'
          && parent.object === identifier
          && parent.parent.type === 'AssignmentExpression'
          && parent.parent.left === parent
      })
    }

    /**
     * Resolve an identifier to the object literal of the `const` it names.
     *
     * @returns {import('estree').ObjectExpression | null}
     */
    function resolveConstObject(identifier) {
      const variable = findVariable(getScope(identifier), identifier.name)
      const definition = variable?.defs[0]

      if (!definition || definition.type !== 'Variable') return UNKNOWN
      if (definition.parent.kind !== 'const') return UNKNOWN
      if (definition.node.id.type !== 'Identifier') return UNKNOWN
      if (definition.node.init?.type !== 'ObjectExpression') return UNKNOWN
      if (isMutated(variable)) return UNKNOWN

      return definition.node.init
    }

    /**
     * Collect the keys of an object literal, following spreads of other
     * `const` object literals.
     *
     * @returns {string[] | null} the keys, or null when they can't be known
     */
    function collectKeys(objectNode, depth = 0) {
      if (depth > MAX_SPREAD_DEPTH) return UNKNOWN

      const keys = []

      for (const property of objectNode.properties) {
        if (property.type === 'SpreadElement') {
          const { argument } = property
          let spreadObject = UNKNOWN

          if (argument.type === 'ObjectExpression') spreadObject = argument
          if (argument.type === 'Identifier') spreadObject = resolveConstObject(argument)
          if (!spreadObject) return UNKNOWN

          const spreadKeys = collectKeys(spreadObject, depth + 1)

          if (!spreadKeys) return UNKNOWN
          keys.push(...spreadKeys)
          continue
        }

        const name = getPropertyName(property)

        if (name === UNKNOWN) return UNKNOWN
        keys.push(name)
      }

      return keys
    }

    function isTriggerCall(node) {
      return node.callee.type === 'MemberExpression'
        && !node.callee.computed
        && node.callee.property.type === 'Identifier'
        && node.callee.property.name === 'trigger'
        && isRootCypress(node, context)
    }

    // .trigger(event, options), .trigger(event, position, options) and
    // .trigger(event, x, y, options): the options object is the last argument
    function getOptionsArgument(node) {
      if (node.arguments.length < 2) return UNKNOWN

      const last = node.arguments[node.arguments.length - 1]

      if (last.type === 'ObjectExpression') return { node: last, inline: true }

      if (last.type === 'Identifier') {
        const resolved = resolveConstObject(last)

        if (resolved) return { node: resolved, inline: false }
      }

      return UNKNOWN
    }

    function getEventName(node) {
      const [first] = node.arguments

      if (first?.type === 'Literal' && typeof first.value === 'string') return first.value

      if (first?.type === 'TemplateLiteral' && first.expressions.length === 0) {
        return first.quasis[0].value.cooked
      }

      return UNKNOWN
    }

    function inferEventConstructor(eventName, keys) {
      if (eventName !== UNKNOWN) {
        const match = EVENT_CONSTRUCTORS.find(([pattern]) => pattern.test(eventName))

        if (match) return match[1]
      }

      if (keys.includes('detail') || eventName?.includes(':')) return 'CustomEvent'

      return UNKNOWN
    }

    function getQuote(node) {
      const raw = node.arguments[0]?.raw

      return raw && raw.startsWith('"') ? '"' : '\''
    }

    function buildSuggestion(optionsNode, eventConstructor, quote) {
      const [firstProperty] = optionsNode.properties
      const openingBrace = sourceCode.getFirstToken(optionsNode)
      const property = `eventConstructor: ${quote}${eventConstructor}${quote}`

      return {
        messageId: 'addEventConstructor',
        data: { eventConstructor },
        fix(fixer) {
          if (firstProperty.loc.start.line === openingBrace.loc.end.line) {
            return fixer.insertTextBefore(firstProperty, `${property}, `)
          }

          const indent = ' '.repeat(firstProperty.loc.start.column)

          return fixer.insertTextBefore(firstProperty, `${property},\n${indent}`)
        },
      }
    }

    return {
      CallExpression(node) {
        if (!isTriggerCall(node)) return

        const eventName = getEventName(node)

        if (eventName !== UNKNOWN && DEFAULT_EVENT_ONLY.test(eventName)) return

        const options = getOptionsArgument(node)

        if (!options) return

        const keys = collectKeys(options.node)

        if (!keys || keys.includes('eventConstructor')) return

        const eventKeys = keys.filter((key) => {
          if (COMMAND_OPTIONS.has(key)) return false
          if (ignoreEventInitKeys && EVENT_INIT_KEYS.has(key)) return false

          return true
        })

        if (eventKeys.length === 0) return

        const eventConstructor = inferEventConstructor(eventName, keys)
        const suggest = []

        // only suggest a fix in place: editing a shared `const` would change
        // every other place that uses it
        if (eventConstructor && options.inline) {
          suggest.push(buildSuggestion(options.node, eventConstructor, getQuote(node)))
        }

        context.report({
          node: options.inline ? options.node : node.arguments[node.arguments.length - 1],
          messageId: 'missingEventConstructor',
          data: { keys: [...new Set(eventKeys)].map((key) => `\`${key}\``).join(', ') },
          suggest,
        })
      },
    }
  },
}
