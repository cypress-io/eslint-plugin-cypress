'use strict'

const { isRootCypress } = require('../utils/is-root-cypress')

const GLOBAL_OBJECTS = ['window', 'globalThis']

const TEST_FUNCTIONS = [
  'describe',
  'context',
  'it',
  'specify',
  'before',
  'beforeEach',
  'after',
  'afterEach',
]

// Commands that yield their subject unchanged, so `cy.window().should(...)`
// still yields the window
const SUBJECT_PRESERVING_COMMANDS = ['should', 'and']

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'disallow depending on `window.Cypress` in tests',
      category: 'Best Practices',
      recommended: false,
      url: 'https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/no-window-cypress.md',
    },
    schema: [
      {
        type: 'object',
        properties: {
          onlyInTestCode: {
            type: 'boolean',
            description:
              'Only check files that use `cy` or call a Mocha test function (`describe`, `it`, `beforeEach`, …).',
            default: true,
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ onlyInTestCode: true }],
    messages: {
      unexpected:
        'Don\'t depend on `window.Cypress` in tests. It ties the test to the runner\'s internals. Use the `Cypress` global, or drive the app through its UI or API.',
    },
  },

  create(context) {
    const { onlyInTestCode } = context.options[0]
    const sourceCode = context.sourceCode

    const pending = []
    let isTestCode = false

    const report = (node) => {
      if (onlyInTestCode) {
        pending.push(node)
      }
      else {
        context.report({ node, messageId: 'unexpected' })
      }
    }

    const isGlobalObject = (node) =>
      node.type === 'Identifier'
      && GLOBAL_OBJECTS.includes(node.name)
      && !isLocallyDefined(node, sourceCode.getScope(node))

    return {
      CallExpression(node) {
        if (isTestFunctionCall(node)) isTestCode = true

        // cy.window().its('Cypress') or cy.window().its('Cypress.foo')
        if (
          node.callee.type === 'MemberExpression'
          && getPropertyName(node.callee) === 'its'
          && isRootCypress(node, context)
          && isCyWindow(node.callee.object)
          && isCypressPath(node.arguments[0])
        ) {
          report(node)
        }
      },

      MemberExpression(node) {
        if (getPropertyName(node) !== 'Cypress') return

        // window.Cypress, globalThis.Cypress, window['Cypress']
        if (isGlobalObject(node.object)) {
          report(node)
          return
        }

        // cy.window().then((win) => win.Cypress)
        if (isCyWindowCallbackParam(node.object, sourceCode.getScope(node))) {
          report(node)
        }
      },

      BinaryExpression(node) {
        // 'Cypress' in window
        if (
          node.operator === 'in'
          && isStringLiteral(node.left, 'Cypress')
          && isGlobalObject(node.right)
        ) {
          report(node)
        }
      },

      'Program:exit'() {
        if (!onlyInTestCode) return
        if (!isTestCode && !referencesCy(sourceCode.scopeManager)) return

        pending.forEach((node) => context.report({ node, messageId: 'unexpected' }))
      },
    }
  },
}

/**
 * The value of a string literal, or of a template literal without
 * expressions. Anything else gives undefined.
 */
function getStaticString(node) {
  if (!node) return undefined

  if (node.type === 'Literal' && typeof node.value === 'string') return node.value

  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked
  }

  return undefined
}

function isStringLiteral(node, value) {
  return getStaticString(node) === value
}

/**
 * The name of the property a MemberExpression accesses: `a.b` and `a['b']`
 * both give 'b'. Computed access with a non-static key gives undefined.
 */
function getPropertyName(node) {
  if (!node.computed) {
    return node.property.type === 'Identifier' ? node.property.name : undefined
  }

  return getStaticString(node.property)
}

/**
 * Whether the code reads or calls `cy` anywhere. Property names (`foo.cy`,
 * `{ cy: 1 }`) and the initialization of a declaration (`const cy = …`) are
 * not references.
 */
function referencesCy(scopeManager) {
  return scopeManager.scopes.some((scope) =>
    scope.references.some((ref) => ref.identifier.name === 'cy' && !ref.init),
  )
}

/**
 * describe(...), it.only(...), context.skip(...) and so on.
 */
function isTestFunctionCall(node) {
  const { callee } = node

  if (callee.type === 'Identifier') return TEST_FUNCTIONS.includes(callee.name)

  return callee.type === 'MemberExpression'
    && callee.object.type === 'Identifier'
    && TEST_FUNCTIONS.includes(callee.object.name)
}

/**
 * Whether an identifier with the name of `identifier` is declared in the code (a variable,
 * parameter, function, class or import) in `scope` or a scope around it.
 * Globals that only come from configuration or the environment have no
 * definitions, so they don't count.
 */
function isLocallyDefined(identifier, scope) {
  const variable = findVariable(identifier, scope)

  return Boolean(variable) && variable.defs.length > 0
}

function findVariable(identifier, scope) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(identifier.name)

    if (variable) return variable
  }

  return undefined
}

/**
 * Whether `node` is `cy.window(...)`, optionally followed by commands that
 * keep the window as their subject (`.should()`, `.and()`).
 */
function isCyWindow(node) {
  if (!node || node.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') {
    return false
  }

  const { object } = node.callee
  const name = getPropertyName(node.callee)

  if (name === 'window') {
    return object.type === 'Identifier' && object.name === 'cy'
  }

  return SUBJECT_PRESERVING_COMMANDS.includes(name) && isCyWindow(object)
}

/**
 * Whether `node` is an Identifier that resolves to the first parameter of a
 * callback passed to `.then()` or `.should()` on `cy.window()`.
 */
function isCyWindowCallbackParam(node, scope) {
  if (node.type !== 'Identifier') return false

  const variable = findVariable(node, scope)
  const definition = variable?.defs[0]

  if (!definition || definition.type !== 'Parameter') return false

  const fn = definition.node

  if (fn.params[0] !== definition.name) return false

  const call = fn.parent

  if (
    !call
    || call.type !== 'CallExpression'
    || !call.arguments.includes(fn)
    || call.callee.type !== 'MemberExpression'
  ) {
    return false
  }

  const method = getPropertyName(call.callee)

  return (method === 'then' || method === 'should') && isCyWindow(call.callee.object)
}

function isCypressPath(node) {
  const path = getStaticString(node)

  return path === 'Cypress' || (typeof path === 'string' && path.startsWith('Cypress.'))
}
