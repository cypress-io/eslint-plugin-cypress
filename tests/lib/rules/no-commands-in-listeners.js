'use strict'

const rule = require('../../../lib/rules/no-commands-in-listeners')
const RuleTester = require('eslint').RuleTester

const ruleTester = new RuleTester()

const on = [{ messageId: 'unexpected', data: { method: 'on' } }]
const once = [{ messageId: 'unexpected', data: { method: 'once' } }]

ruleTester.run('no-commands-in-listeners', rule, {

  valid: [
    // commands outside of listeners
    { code: 'cy.get(\'button\').click()' },
    { code: 'it(\'works\', () => { cy.visit(\'/\') })' },

    // listeners without commands
    { code: 'Cypress.on(\'uncaught:exception\', () => false)' },
    { code: 'Cypress.on(\'uncaught:exception\', (err) => { console.log(err.message); return false })' },
    { code: 'Cypress.once(\'test:before:run\', function () { Cypress.env(\'ready\', true) })' },

    // Cypress.* utilities are not commands
    { code: 'Cypress.on(\'test:before:run\', () => { Cypress.env(\'a\', 1) })' },

    // cy.on listeners are cleaned up by Cypress and are out of scope
    { code: 'cy.on(\'window:alert\', () => { cy.log(\'alert\') })' },

    // a command that merely sits next to the listener, not inside it
    { code: 'Cypress.on(\'uncaught:exception\', () => false); cy.visit(\'/\')' },

    // only the second argument is the listener
    { code: 'Cypress.on(cy.get(\'a\'), () => false)' },

    // not the global Cypress object
    { code: 'other.on(\'event\', () => { cy.get(\'a\') })' },
    { code: 'Cypress.off(\'event\', () => { cy.get(\'a\') })' },

    // listener passed by reference cannot be analysed
    { code: 'Cypress.on(\'event\', handler)' },
  ],

  invalid: [
    {
      code: 'Cypress.on(\'uncaught:exception\', () => { cy.get(\'button\').click() })',
      errors: on,
    },
    {
      code: 'Cypress.on(\'test:before:run\', function () { cy.log(\'hello\') })',
      errors: on,
    },
    {
      code: 'Cypress.once(\'test:before:run\', () => { cy.visit(\'/\') })',
      errors: once,
    },
    {
      // arrow function with an expression body
      code: 'Cypress.on(\'uncaught:exception\', () => cy.log(\'caught\'))',
      errors: on,
    },
    {
      // each command chain is reported once
      code: 'Cypress.on(\'event\', () => { cy.get(\'a\').click(); cy.get(\'b\').click() })',
      errors: [...on, ...on],
    },
    {
      // inside a listener defined within a hook
      code: 'beforeEach(() => { Cypress.on(\'uncaught:exception\', () => { cy.log(\'x\') }) })',
      errors: on,
    },
    {
      // nested callback inside the listener
      code: 'Cypress.on(\'event\', () => { setTimeout(() => { cy.get(\'a\') }) })',
      errors: on,
    },
  ],
})
