# cypress/prefer-cypress-actions

📝 Enforce Cypress actions instead of `.trigger()` for the events they fire.

💡 This rule is manually fixable by [editor suggestions](https://eslint.org/docs/latest/use/core-concepts#rule-suggestions).

<!-- end auto-generated rule header -->

Where Cypress has an action for an event, use the action instead of building the event by hand with [`.trigger()`](https://on.cypress.io/trigger).
Actions such as [`.click()`](https://on.cypress.io/click), [`.dblclick()`](https://on.cypress.io/dblclick), [`.rightclick()`](https://on.cypress.io/rightclick) and [`cy.press()`](https://on.cypress.io/press) fire the events a user's input does, in order, after [actionability](https://on.cypress.io/interacting-with-elements) checks.
`.trigger()` fires one event and skips the rest, so a test can pass even though a user couldn't do the same thing.

## Rule Details

This rule reports `.trigger()` calls in a `cy` chain whose event name is a string and that pass no event properties.
The options object may only hold command options that the actions also accept: `animationDistanceThreshold`, `force`, `log`, `scrollBehavior`, `timeout` and `waitForAnimations`.

| `.trigger()` call                                                      | Suggested action                      |
| ---------------------------------------------------------------------- | ------------------------------------- |
| `.trigger('click')`                                                    | `.click()`                            |
| `.trigger('dblclick')`                                                 | `.dblclick()`                         |
| `.trigger('contextmenu')`                                              | `.rightclick()`                       |
| `cy.document()` or `cy.window()` `.trigger('keydown', { key: 'Tab' })` | `cy.press(Cypress.Keyboard.Keys.TAB)` |

`.click()`, `.dblclick()` and `.rightclick()` need a DOM element subject, so the click events aren't reported on `cy.document()`, `cy.window()`, `cy.wrap(document)` or `cy.wrap(window)`, or on a value read from them with `.its()`, `.invoke()` or `.then()`.
A position string, or `x` and `y` numbers, and the options object carry over to the suggested action.

For `keydown`, `keyup` and `keypress` on `cy.document()` or `cy.window()`, the only event property allowed is `key`, set to a key that [`cy.press()`](https://on.cypress.io/press) supports: a `Cypress.Keyboard.Keys` value such as `'Escape'`, `'Tab'`, `'Enter'`, an arrow key, or `' '` for the space bar.
Browsers fire `keypress` only for keys that type a character, so `keypress` is reported for `'Enter'` and `' '` only.
The `cy.press()` suggestion keeps the `log` and `timeout` options. It's only offered when the trigger ends its chain and the chain has no comments, since the suggestion replaces the whole chain.

`cy.press()` needs Cypress 15.1.0 or later for these keys, and 15.3.0 or later for `Escape`.
Cypress 14.3.0 to 15.0.x supports `Tab` only.
On an older version, turn this rule off or don't apply the `cy.press()` suggestions.

This rule offers suggestions rather than an automatic fix, so a person should check that the test still does what it means to.
An action adds actionability checks and fires more events than `.trigger()`.
`cy.press()` sends a native keydown, keypress (for character keys) and keyup to the focused element, and the browser runs the key's default action, so `Tab`, for example, moves focus.
Handlers on the document or window still get the events as they bubble up, unless an element stops them on the way.

Examples of **incorrect** code for this rule:

```js
cy.get('button').trigger('click')
cy.get('button').trigger('click', { force: true })
cy.get('button').trigger('click', 'topLeft')
cy.get('li').trigger('dblclick')
cy.get('li').trigger('contextmenu')
cy.document().trigger('keydown', { key: 'Escape' })
```

Examples of **correct** code for this rule:

```js
cy.get('button').click()
cy.get('button').click({ force: true })
cy.get('button').click('topLeft')
cy.get('li').dblclick()
cy.get('li').rightclick()
cy.press(Cypress.Keyboard.Keys.ESC)

// The event needs properties an action can't set
cy.get('button').trigger('click', {
  eventConstructor: 'MouseEvent',
  clientX: 10,
})
cy.document().trigger('keydown', {
  eventConstructor: 'KeyboardEvent',
  key: 'k',
  ctrlKey: true,
})

// No action fires these events
cy.get('.thumb').trigger('mousedown', { button: 0 })
cy.get('input').trigger('change')
```

## When Not To Use It

If your tests deliberately fire single events, for example to check how a component handles one event in isolation, turn this rule off for those tests.
