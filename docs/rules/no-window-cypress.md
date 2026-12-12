# cypress/no-window-cypress

📝 Disallow depending on `window.Cypress` in tests.

<!-- end auto-generated rule header -->

A test shouldn't branch on `window.Cypress` or reach into the app through it. Checking `window.Cypress` ties the test to the runner's internals rather than to what the app does, so the test tells you less about how the app behaves for real users.

What should a test do instead? Use the [`Cypress`](https://on.cypress.io/api) global directly (`Cypress.env()`, `Cypress.config()`, `Cypress.Keyboard`), and drive the application under test through its UI or its API ([`cy.request()`](https://on.cypress.io/request), [`cy.intercept()`](https://on.cypress.io/intercept)).

Application code is different: an app that checks `if (window.Cypress) { window.store = store }` to expose its store to tests is a common, legitimate pattern. By default this rule only checks test code, so app code that lives in the same project isn't reported. See [Options](#options).

## Rule Details

This rule reports:

- `window.Cypress` and `globalThis.Cypress`, including `window['Cypress']`, when `window` or `globalThis` is the global and not a local variable of that name
- `'Cypress' in window` and `'Cypress' in globalThis`
- `win.Cypress`, where `win` is the first parameter of a `.then()` or `.should()` callback on [`cy.window()`](https://on.cypress.io/window)
- `cy.window().its('Cypress')`, and any `its()` path that starts with `Cypress.`

It doesn't report the `Cypress` global itself, or anything accessed on it.

Examples of **incorrect** code for this rule:

```js
it('loads', () => {
  if (window.Cypress) {
    cy.visit('/')
  }
})

it('runs in Cypress', () => {
  expect('Cypress' in window).to.be.true
})

cy.window().then((win) => {
  win.Cypress.log({ name: 'x' })
})

cy.window().its('Cypress')
```

Examples of **correct** code for this rule:

```js
it('loads', () => {
  cy.visit(Cypress.env('url'))
})

cy.press(Cypress.Keyboard.Keys.ESC)

Cypress.log({ name: 'x' })

// reach the store the app exposes on window with .its() and .invoke()
cy.window().its('store').invoke('getState')
```

## Options

<!-- begin auto-generated rule options list -->

| Name             | Description                                                                                       | Type    | Default |
| :--------------- | :------------------------------------------------------------------------------------------------ | :------ | :------ |
| `onlyInTestCode` | Only check files that use `cy` or call a Mocha test function (`describe`, `it`, `beforeEach`, …). | Boolean | `true`  |

<!-- end auto-generated rule options list -->

### `onlyInTestCode`

When `true` (the default), the rule only checks a file that references `cy` or calls one of the Mocha functions `describe`, `context`, `it`, `specify`, `before`, `beforeEach`, `after` or `afterEach`. A file with none of these, such as the app code a test runs against, is skipped:

```js
// app.js: not reported with the default options
if (window.Cypress) {
  window.store = store
}
```

Set it to `false` to report every file the rule runs on, for example when your ESLint config already applies the rule to test files only:

```js
rules: {
  'cypress/no-window-cypress': ['error', { onlyInTestCode: false }],
}
```

## When Not To Use It

If your tests deliberately coordinate with app code through `window.Cypress`, for example in a test written to demonstrate that very pattern, turn this rule off for that file or line.
