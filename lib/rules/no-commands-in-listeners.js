'use strict'

// ------------------------------------------------------------------------------
// Rule Definition
// ------------------------------------------------------------------------------

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow `cy` commands in `Cypress.on`/`once` listeners',
      category: 'Possible Errors',
      recommended: false,
      url: 'https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/no-commands-in-listeners.md',
    },
    fixable: null,
    schema: [],
    messages: {
      unexpected: 'Do not use Cypress commands inside a Cypress.{{ method }} listener. They are not queued from within an event listener',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()

    // ----------------------------------------------------------------------
    // Helpers
    // ----------------------------------------------------------------------

    // `cy.get(...)` is the head of a chain such as `cy.get(...).click()`.
    // Only the head is reported, so a chain produces a single error.
    function isCommandChainHead(node) {
      return node.callee.type === 'MemberExpression'
        && node.callee.object.type === 'Identifier'
        && node.callee.object.name === 'cy'
    }

    // Returns 'on' or 'once' for `Cypress.on(...)` / `Cypress.once(...)`
    function getListenerMethod(node) {
      if (node.type !== 'CallExpression') {
        return undefined
      }

      const { callee } = node

      if (callee.type === 'MemberExpression'
        && !callee.computed
        && callee.object.type === 'Identifier'
        && callee.object.name === 'Cypress'
        && callee.property.type === 'Identifier'
        && (callee.property.name === 'on' || callee.property.name === 'once')) {
        return callee.property.name
      }

      return undefined
    }

    // Is `fn` the callback (second argument) of a `Cypress.on` / `Cypress.once` call?
    function getListenerMethodOfFunction(fn) {
      const parent = fn.parent
      const method = parent && getListenerMethod(parent)

      return method && parent.arguments[1] === fn ? method : undefined
    }

    function getAncestors(node) {
      return sourceCode.getAncestors
        ? sourceCode.getAncestors(node)
        : context.getAncestors()
    }

    // ----------------------------------------------------------------------
    // Public
    // ----------------------------------------------------------------------

    return {
      CallExpression(node) {
        if (!isCommandChainHead(node)) {
          return
        }

        // The closest enclosing listener decides which method name is reported
        const method = getAncestors(node)
          .filter((n) => n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression')
          .map(getListenerMethodOfFunction)
          .filter(Boolean)
          .pop()

        if (method) {
          context.report({ node, messageId: 'unexpected', data: { method } })
        }
      },
    }
  },
}
