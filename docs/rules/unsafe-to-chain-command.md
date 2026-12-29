# cypress/unsafe-to-chain-command

📝 Disallow actions within chains.

💼 This rule is enabled in the ✅ `recommended` config.

<!-- end auto-generated rule header -->

The rule allows a standalone chain ending in a [`.then()`](https://docs.cypress.io/api/commands/then)
call with a parameterless arrow function, optionally preceded by an options object literal.

```js
cy.get('button')
  .click()
  .then(() => doWork())
cy.get('input')
  .type('text')
  .then({ timeout: 1000 }, () => doWork())
```

The arrow cannot read the subject through its parameters or its own `arguments`.
It can still use a previously captured element through a closure.
The rule keeps reporting chains that continue after `.then()` or whose result is
assigned or returned because Cypress can pass the original subject through.

### Options

<!-- begin auto-generated rule options list -->

| Name      | Description                                                 | Type  | Default |
| :-------- | :---------------------------------------------------------- | :---- | :------ |
| `methods` | An additional list of methods to check for unsafe chaining. | Array | `[]`    |

<!-- end auto-generated rule options list -->

## Typed Linting

If [Typed Linting](../../README.md#typed-linting) is enabled, this rule also catches unsafe chaining even when the Cypress chain was started from a helper function.

```js
function getTodo() {
  return cy.get('.todo')
}

getTodo().type('todo A{enter}').type('todo B{enter}')
```

## Further Reading

See [retry-ability guide](https://docs.cypress.io/app/core-concepts/retry-ability#Actions-should-be-at-the-end-of-chains-not-the-middle).
