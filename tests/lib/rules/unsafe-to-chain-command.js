'use strict'

const rule = require('../../../lib/rules/unsafe-to-chain-command')
const tsParser = require('@typescript-eslint/parser')
const { RuleTester } = require('@typescript-eslint/rule-tester')

const ruleTester = new RuleTester()

const errors = [{ messageId: 'unexpected' }]

const tests = {
  valid: [
    {
      code: 'cy.get("new-todo").type("todo A{enter}"); cy.get("new-todo").type("todo B{enter}"); cy.get("new-todo").should("have.class", "active");',
    },
    { code: 'cy.focused().should("be.visible");' },
    { code: 'cy.submitBtn().click();' },
    { code: 'cy.get("button").click().then(() => doWork());' },
    { code: 'cy.get("input").type("text").then({ timeout: 1000 }, () => { doWork(); });' },
  ],

  invalid: [
    { code: 'cy.get("new-todo").type("todo A{enter}").should("have.class", "active");', errors },
    { code: 'cy.get("new-todo").type("todo A{enter}").type("todo B{enter}");', errors },
    { code: 'cy.get("new-todo").focus().should("have.class", "active");', errors },
    { code: 'cy.get("button").click().then(($button) => check($button));', errors },
    { code: 'cy.get("button").click().then({ timeout: 1000 }, (...args) => check(args[0]));', errors },
    { code: 'cy.get("button").click().then(function () { check(arguments[0]); });', errors },
    { code: 'cy.get("button").click().then(check);', errors },
    { code: 'cy.get("button").click().then(options, () => doWork());', errors },
    { code: 'cy.get("button").click().then(() => {}).should("be.visible");', errors },
    { code: 'const chain = cy.get("button").click().then(() => {});', errors },
    { code: 'function run() { return cy.get("button").click().then(() => {}); }', errors },
    { code: 'cy.get("button").click().should(() => doWork());', errors },
    { code: 'cy.get("button").click()[then](() => doWork());', errors },
    {
      code: 'cy.get("new-todo").customType("todo A{enter}").customClick();',
      options: [{ methods: ['customType', 'customClick'] }],
      errors,
    },
    {
      code: 'cy.get("new-todo").customPress("Enter").customScroll();',
      options: [{ methods: ['customPress', 'customScroll'] }],
      errors,
    },
  ],
}

const typedTests = {
  valid: [
    ...tests.valid,
    {
      code: `
        /// <reference types="cypress" />
        function getTodo() {
          return cy.get("new-todo");
        }
        getTodo().type("todo A{enter}"); 
        getTodo().type("todo B{enter}");
        getTodo().click().then(() => doWork());
      `,
    },
  ],

  invalid: [
    ...tests.invalid,
    {
      code: `
        /// <reference types="cypress" />
        function getTodo() {
          return cy.get("new-todo");
        }        
        getTodo().type("todo A{enter}").type("todo B{enter}");
      `, errors,
    },
  ],
}

ruleTester.run('action-ends-chain', rule, tests)

const typedRuleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: {
      projectService: {
        allowDefaultProject: ['*.ts'],
      },
    },
  },
})

typedRuleTester.run('action-ends-chain', rule, typedTests)
