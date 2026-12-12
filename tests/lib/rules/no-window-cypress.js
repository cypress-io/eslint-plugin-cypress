'use strict'

const rule = require('../../../lib/rules/no-window-cypress')
const RuleTester = require('eslint').RuleTester

const ruleTester = new RuleTester()

const errors = [{ messageId: 'unexpected' }]

const appCode = 'if (window.Cypress) { window.store = store }'

ruleTester.run('no-window-cypress', rule, {
  valid: [
    // app code: no cy and no test functions, so out of scope by default
    { code: appCode },
    { code: appCode, options: [{ onlyInTestCode: true }] },
    { code: 'if (\'Cypress\' in window) { start() }' },
    { code: 'const cy = 1; foo.cy = 2; const o = { cy: 3 }; if (window.Cypress) {}' },

    // the Cypress global is fine
    { code: 'cy.press(Cypress.Keyboard.Keys.ESC)' },
    { code: 'it(\'x\', () => { cy.visit(Cypress.env(\'url\')) })' },
    { code: 'it(\'x\', () => { cy.request(Cypress.config(\'baseUrl\')) })' },
    { code: 'it(\'x\', () => { Cypress.log({ name: \'x\' }) })' },

    // local variables named window or globalThis
    { code: 'it(\'x\', () => { const window = { Cypress: 1 }; expect(window.Cypress).to.eq(1) })' },
    { code: 'it(\'x\', () => { const globalThis = { Cypress: 1 }; expect(globalThis.Cypress).to.eq(1) })' },
    { code: 'function check (window) { return window.Cypress } it(\'x\', () => {})' },
    { code: 'it(\'x\', () => { const window = {}; expect(\'Cypress\' in window).to.be.false })' },

    // other properties of window
    { code: 'it(\'x\', () => { expect(window.store).to.exist })' },
    { code: 'it(\'x\', () => { const key = \'Cypress\'; expect(window[key]).to.exist })' },
    { code: 'it(\'x\', () => { expect(\'store\' in window).to.be.true })' },

    // win.Cypress where win isn't the window yielded by cy.window()
    { code: 'cy.wrap(obj).then((win) => { win.Cypress.log() })' },
    { code: 'cy.window().then((a, win) => { win.Cypress.log() })' },
    { code: 'cy.window().its(\'store\').then((win) => { win.Cypress.log() })' },
    { code: 'cy.window().each((win) => { win.Cypress.log() })' },
    { code: 'cy.window().then((win) => { const other = {}; other.Cypress.log() })' },

    // its() with other paths, or not on cy.window()
    { code: 'cy.window().its(\'store\').invoke(\'getState\')' },
    { code: 'cy.window().its(\'CypressStore\')' },
    { code: 'cy.window().its(\'store.Cypress\')' },
    { code: 'cy.wrap(obj).its(\'Cypress\')' },
    { code: 'foo.window().its(\'Cypress\')' },
  ],

  invalid: [
    // a) window.Cypress / globalThis.Cypress
    { code: 'it(\'loads\', () => { if (window.Cypress) { cy.visit(\'/\') } })', errors },
    { code: 'it(\'x\', () => { globalThis.Cypress.log() })', errors },
    { code: 'it(\'x\', () => { window[\'Cypress\'].log() })', errors },
    { code: 'it(\'x\', () => { window[`Cypress`].log() })', errors },
    { code: 'describe(\'x\', () => { before(() => { window.Cypress.foo = 1 }) })', errors },
    { code: 'it.only(\'x\', () => { window.Cypress })', errors },
    { code: 'cy.get(\'a\'); const c = window.Cypress', errors },
    // shadowed only in an unrelated scope
    { code: 'function f (window) {} it(\'x\', () => { window.Cypress })', errors },

    // b) 'Cypress' in window / globalThis
    { code: 'it(\'x\', () => { expect(\'Cypress\' in window).to.be.true })', errors },
    { code: 'it(\'x\', () => { expect(\'Cypress\' in globalThis).to.be.true })', errors },

    // c) W.Cypress where W is the window yielded by cy.window()
    { code: 'cy.window().then((win) => { win.Cypress.log({ name: \'x\' }) })', errors },
    { code: 'cy.window().then(function (w) { w[\'Cypress\'].log() })', errors },
    { code: 'cy.window().should((win) => { expect(win.Cypress).to.exist })', errors },
    { code: 'cy.window({ log: false }).then((win) => { win.Cypress.log() })', errors },
    { code: 'cy.window().should(\'have.property\', \'store\').then((win) => { win.Cypress.log() })', errors },
    { code: 'cy.window().then({ timeout: 1000 }, (win) => { win.Cypress.log() })', errors },
    { code: 'cy.window().then((win) => { const f = () => win.Cypress; f() })', errors },

    // d) cy.window().its('Cypress') or its('Cypress.…')
    { code: 'cy.window().its(\'Cypress\')', errors },
    { code: 'cy.window().its(\'Cypress.env\')', errors },
    { code: 'cy.window().its(`Cypress`).should(\'exist\')', errors },
    { code: 'cy.window().should(\'exist\').its(\'Cypress\')', errors },

    // several reports in one file
    {
      code: 'it(\'x\', () => { if (window.Cypress && \'Cypress\' in window) {} })',
      errors: [{ messageId: 'unexpected' }, { messageId: 'unexpected' }],
    },

    // onlyInTestCode: false reports everywhere, app code included
    { code: appCode, options: [{ onlyInTestCode: false }], errors },
    { code: 'if (\'Cypress\' in globalThis) { start() }', options: [{ onlyInTestCode: false }], errors },
  ],
})
