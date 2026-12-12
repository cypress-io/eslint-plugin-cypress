# cypress/require-trigger-event-constructor

📝 Require `eventConstructor` when `.trigger()` passes event properties.

💡 This rule is manually fixable by [editor suggestions](https://eslint.org/docs/latest/use/core-concepts#rule-suggestions).

<!-- end auto-generated rule header -->

[`.trigger()`](https://on.cypress.io/trigger) creates a plain `Event` by default and attaches every property you pass to it as is.
A handler that checks the event's type (`event instanceof MouseEvent`), or reads a property the browser calculates (such as `pageX` from `clientX`), gets something no real input produces.

When `.trigger()` passes event properties, pass the matching `eventConstructor` so the event is the type a real user's input creates.
Where a Cypress action fits, such as [`.click()`](https://on.cypress.io/click), [`.type()`](https://on.cypress.io/type), or [`cy.press()`](https://on.cypress.io/press), prefer the action instead.

## Rule Details

This rule reports a `.trigger()` call in a Cypress chain whose options object has a key other than the command's own options (`animationDistanceThreshold`, `force`, `log`, `scrollBehavior`, `timeout`, and `waitForAnimations`) and no `eventConstructor`.

The options object can be written inline, or be a `const` object literal declared in scope.
The rule follows spreads of `const` object literals too.
When it can't know every key, such as a spread of a function parameter, a computed key, or an imported object, it doesn't report.

Touch events (`touchstart`, `touchmove`, `touchend`, `touchcancel`) are never reported.
The `TouchEvent` constructor needs real `Touch` objects in `touches`, and some browsers don't have it at all, so these events are best triggered with the default `Event` and plain objects such as `{ clientX, clientY }`.

For an inline options object, the rule suggests the constructor that matches the event name:

| Event name                                                | Suggested `eventConstructor` |
| :-------------------------------------------------------- | :--------------------------- |
| `click`, `dblclick`, `contextmenu`, `mouse*`              | `MouseEvent`                 |
| `keydown`, `keyup`, `keypress`                            | `KeyboardEvent`              |
| `drag*`, `drop`                                           | `DragEvent`                  |
| `pointer*`, `gotpointercapture`, `lostpointercapture`     | `PointerEvent`               |
| `wheel`                                                   | `WheelEvent`                 |
| `focus`, `blur`, `focusin`, `focusout`                    | `FocusEvent`                 |
| `input`, `beforeinput`                                    | `InputEvent`                 |
| `compositionstart`, `compositionupdate`, `compositionend` | `CompositionEvent`           |
| Any other name containing `:`, or options with a `detail` | `CustomEvent`                |

The rule doesn't suggest a fix when the options object is a shared `const`, since adding the constructor there changes every other place that uses it.

Examples of **incorrect** code for this rule:

```js
cy.get('button').trigger('mouseover', { bubbles: false })
cy.get('.target').trigger('mousedown', { button: 0 })
cy.document().trigger('keydown', { key: 'k', ctrlKey: true })
cy.get('[data-cy=cart]').trigger('cart:updated', { detail: { count: 3 } })

const pointer = { pointerId: 1, pointerType: 'mouse', isPrimary: true }
cy.get('[data-cy=volume-thumb]').trigger('pointerdown', {
  ...pointer,
  clientX: 10,
})
```

Examples of **correct** code for this rule:

```js
cy.get('button').trigger('mouseup')
cy.get('input').trigger('change', { force: true })

cy.get('.target').trigger('mousedown', {
  eventConstructor: 'MouseEvent',
  button: 0,
})

const drag = { eventConstructor: 'DragEvent', dataTransfer: new DataTransfer() }
cy.get('[data-cy=card]').trigger('dragstart', drag)
cy.get('[data-cy=done-column]').trigger('drop', drag)
```

## Options

<!-- begin auto-generated rule options list -->

| Name                  | Description                                                                                                   | Type    | Default |
| :-------------------- | :------------------------------------------------------------------------------------------------------------ | :------ | :------ |
| `ignoreEventInitKeys` | Allow `bubbles`, `cancelable`, and `composed` without `eventConstructor`, since a plain `Event` accepts them. | Boolean | `false` |

<!-- end auto-generated rule options list -->

### `ignoreEventInitKeys`

A plain `Event` accepts `bubbles`, `cancelable`, and `composed` in its constructor, so they work without `eventConstructor`.
By default this rule still reports them, so that every event that passes properties is built with the right type.
Set `ignoreEventInitKeys` to `true` to allow them on their own:

```js
/* eslint cypress/require-trigger-event-constructor: ["error", { "ignoreEventInitKeys": true }] */

cy.get('button').trigger('mouseover', { bubbles: false }) // allowed
cy.get('button').trigger('mousedown', { bubbles: false, button: 0 }) // still reported
```

## When Not To Use It

If your tests rely on the default `Event`, for example to show what it does, turn this rule off for those files.
