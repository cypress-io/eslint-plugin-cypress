'use strict'

// ------------------------------------------------------------------------------
// Rule Definition
// ------------------------------------------------------------------------------

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'disallow using `force: true` with action commands',
      category: 'Possible Errors',
      recommended: false,
      url: 'https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/no-force.md',
    },
    fixable: null, // or "code" or "whitespace"
    schema: [],
    messages: {
      unexpected: 'Do not use force on click and type calls',
    },
  },

  create(context) {
    // variables should be defined here

    // ----------------------------------------------------------------------
    // Helpers
    // ----------------------------------------------------------------------
    function isCallingClickOrType(node) {
      const allowedMethods = ['click', 'dblclick', 'type', 'trigger', 'check', 'rightclick', 'focus', 'select']

      return node.property && node.property.type === 'Identifier'
        && allowedMethods.includes(node.property.name)
    }

    // Only the segment whose callee.object is `cy` (not full chain root):
    // deepCheck walks parents from that node to find `.click()` / `{ force }`.
    function isCypressCall(node) {
      return node.callee.type === 'MemberExpression'
        && node.callee.object.type === 'Identifier'
        && node.callee.object.name === 'cy'
    }

    function isForceKey(key) {
      return Boolean(key)
        && ((key.type === 'Identifier' && key.name === 'force')
          || (key.type === 'Literal' && key.value === 'force'))
    }

    function hasOptionForce(node) {
      return node.arguments && node.arguments.length
        && node.arguments.some((arg) => {
          return arg.type === 'ObjectExpression' && arg.properties.some((propNode) => isForceKey(propNode.key))
        })
    }

    function deepCheck(node, checkFunc) {
      let currentNode = node

      while (currentNode.parent) {
        if (checkFunc(currentNode.parent)) {
          return true
        }

        currentNode = currentNode.parent
      }

      return false
    }

    // ----------------------------------------------------------------------
    // Public
    // ----------------------------------------------------------------------

    return {

      CallExpression(node) {
        if (isCypressCall(node) && deepCheck(node, isCallingClickOrType) && deepCheck(node, hasOptionForce)) {
          context.report({ node, messageId: 'unexpected' })
        }
      },

    }
  },
}
