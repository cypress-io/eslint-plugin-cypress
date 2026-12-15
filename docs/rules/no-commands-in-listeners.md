# cypress/no-commands-in-listeners

📝 Disallow `cy` commands in `Cypress.on`/`once` listeners.

<!-- end auto-generated rule header -->

Cypress commands are queued and run in order by the Cypress command queue. A listener registered with [`Cypress.on()`](https://docs.cypress.io/api/cypress-api/catalog-of-events) or `Cypress.once()` runs outside of that queue, so a `cy` command called inside it does nothing. See [cypress-io/cypress#6316](https://github.com/cypress-io/cypress/issues/6316).

## Rule Details

This rule reports any `cy` command chain used inside a function passed as the listener to `Cypress.on()` or `Cypress.once()`.

Examples of **incorrect** code for this rule:

```js
Cypress.on('uncaught:exception', () => {
  cy.log('caught an exception')
  return false
})

Cypress.once('test:before:run', function () {
  cy.visit('/')
})
```

Examples of **correct** code for this rule:

```js
Cypress.on('uncaught:exception', () => {
  console.log('caught an exception')
  return false
})

// Run commands from a hook or a test instead
beforeEach(() => {
  cy.visit('/')
})
```

`cy.on()` listeners are not covered by this rule.
