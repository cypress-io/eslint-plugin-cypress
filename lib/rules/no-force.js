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
      unexpected: 'Do not use force on action commands',
    },
  },

  create(context) {
    // variables should be defined here

    // ----------------------------------------------------------------------
    // Helpers
    // ----------------------------------------------------------------------
    const actionCommands = new Set([
      'check', 'clear', 'click', 'dblclick', 'focus', 'rightclick',
      'select', 'selectFile', 'trigger', 'type', 'uncheck',
    ])

    function isActionCall(node) {
      return node.callee.type === 'MemberExpression'
        && node.callee.property.type === 'Identifier'
        && actionCommands.has(node.callee.property.name)
    }

    // Only the segment whose callee.object is `cy` (not full chain root):
    // isChainForced walks up the chain from that node to find `.click({ force })`.
    function isCypressCall(node) {
      return node.callee.type === 'MemberExpression'
        && node.callee.object.type === 'Identifier'
        && node.callee.object.name === 'cy'
    }

    function hasOptionForce(node) {
      return node.arguments.some((arg) => {
        return arg.type === 'ObjectExpression' && arg.properties.some((propNode) => {
          return propNode.key
            && propNode.key.name === 'force'
            && propNode.value.value !== false
        })
      })
    }

    function isChainForced(node) {
      let currentNode = node

      while (currentNode.parent.type === 'MemberExpression'
        && currentNode.parent.object === currentNode
        && currentNode.parent.parent.type === 'CallExpression'
        && currentNode.parent.parent.callee === currentNode.parent) {
        currentNode = currentNode.parent.parent

        if (isActionCall(currentNode) && hasOptionForce(currentNode)) {
          return true
        }
      }

      return false
    }

    // ----------------------------------------------------------------------
    // Public
    // ----------------------------------------------------------------------

    return {

      CallExpression(node) {
        if (isCypressCall(node) && isChainForced(node)) {
          context.report({ node, messageId: 'unexpected' })
        }
      },

    }
  },
}
