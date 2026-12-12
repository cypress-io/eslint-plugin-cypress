'use strict'

const rule = require('../../../lib/rules/require-trigger-event-constructor')
const RuleTester = require('eslint').RuleTester

const ruleTester = new RuleTester()

function missing(keys, suggestion) {
  return {
    messageId: 'missingEventConstructor',
    data: { keys },
    suggestions: suggestion ? [suggestion] : [],
  }
}

function add(eventConstructor, output) {
  return { messageId: 'addEventConstructor', data: { eventConstructor }, output }
}

ruleTester.run('require-trigger-event-constructor', rule, {
  valid: [
    // no event properties
    { code: 'cy.get(\'button\').trigger(\'mouseup\')' },
    { code: 'cy.get(\'button\').trigger(\'mousedown\', \'topLeft\')' },
    { code: 'cy.get(\'button\').trigger(\'mousedown\', 15, 40)' },
    { code: 'cy.get(\'input\').trigger(\'change\', { force: true })' },
    { code: 'cy.get(\'input\').trigger(\'change\', { log: false, timeout: 1000, waitForAnimations: false })' },
    { code: 'cy.get(\'input\').trigger(\'change\', { scrollBehavior: false, animationDistanceThreshold: 10 })' },

    // eventConstructor already passed
    { code: 'cy.get(\'.target\').trigger(\'mousedown\', { eventConstructor: \'MouseEvent\', button: 0 })' },
    { code: 'cy.get(\'.target\').trigger(\'mousedown\', \'topLeft\', { eventConstructor: \'MouseEvent\', button: 0 })' },
    { code: 'cy.get(\'.target\').trigger(\'mousedown\', 15, 40, { eventConstructor: \'MouseEvent\', button: 0 })' },
    {
      code: `
        const drag = { eventConstructor: 'DragEvent', dataTransfer: new DataTransfer() }
        cy.get('[data-cy=card]').trigger('dragstart', drag)
      `,
    },
    {
      code: `
        const pointer = { eventConstructor: 'PointerEvent', pointerId: 1, pointerType: 'mouse', isPrimary: true }
        cy.get('[data-cy=volume-thumb]').trigger('pointerdown', { ...pointer, clientX: 10 })
      `,
    },
    { code: 'cy.get(\'.target\').trigger(\'mousedown\', { \'eventConstructor\': \'MouseEvent\', button: 0 })' },

    // keys can't be known, so don't guess
    { code: 'cy.document().trigger(\'keydown\', { ...event })' },
    { code: 'cy.get(\'.target\').trigger(\'mousedown\', { [prop]: 0 })' },
    { code: 'cy.get(\'.target\').trigger(\'mousedown\', options)' },
    { code: 'cy.get(\'.target\').trigger(\'mousedown\', getOptions())' },
    {
      code: `
        let options = { button: 0 }
        cy.get('.target').trigger('mousedown', options)
      `,
    },
    {
      code: `
        const options = { button: 0 }
        options.eventConstructor = 'MouseEvent'
        cy.get('.target').trigger('mousedown', options)
      `,
    },
    {
      code: `
        import { options } from './options'
        cy.get('.target').trigger('mousedown', options)
      `,
      languageOptions: { sourceType: 'module' },
    },
    {
      code: `
        function drag (options) {
          cy.get('.target').trigger('mousedown', options)
        }
      `,
    },

    // touch events take plain objects with the default Event
    { code: 'cy.get(\'[data-cy=carousel]\').trigger(\'touchstart\', { touches: [{ clientX: 300, clientY: 100 }] })' },
    { code: 'cy.get(\'[data-cy=carousel]\').trigger(`touchend`, { touches: [], changedTouches: [{ clientX: 50 }] })' },

    // not a Cypress chain
    { code: '$(\'.target\').trigger(\'mousedown\', { button: 0 })' },
    { code: 'emitter.trigger(\'mousedown\', { button: 0 })' },

    // ignoreEventInitKeys
    {
      code: 'cy.get(\'button\').trigger(\'mouseover\', { bubbles: false })',
      options: [{ ignoreEventInitKeys: true }],
    },
    {
      code: 'cy.get(\'button\').trigger(\'mousedown\', { cancelable: false, composed: true, force: true })',
      options: [{ ignoreEventInitKeys: true }],
    },
  ],

  invalid: [
    {
      code: 'cy.get(\'button\').trigger(\'mouseover\', { bubbles: false })',
      errors: [missing('`bubbles`', add('MouseEvent', 'cy.get(\'button\').trigger(\'mouseover\', { eventConstructor: \'MouseEvent\', bubbles: false })'))],
    },
    {
      code: 'cy.get(\'button\').trigger(\'mousemove\', { clientX: 200, clientY: 300 })',
      errors: [missing('`clientX`, `clientY`', add('MouseEvent', 'cy.get(\'button\').trigger(\'mousemove\', { eventConstructor: \'MouseEvent\', clientX: 200, clientY: 300 })'))],
    },
    {
      code: 'cy.get(\'.target\').trigger(\'mousedown\', { button: 2 })',
      errors: [missing('`button`', add('MouseEvent', 'cy.get(\'.target\').trigger(\'mousedown\', { eventConstructor: \'MouseEvent\', button: 2 })'))],
    },
    {
      code: 'cy.document().trigger(\'keydown\', { key: \'k\', ctrlKey: true })',
      errors: [missing('`key`, `ctrlKey`', add('KeyboardEvent', 'cy.document().trigger(\'keydown\', { eventConstructor: \'KeyboardEvent\', key: \'k\', ctrlKey: true })'))],
    },
    {
      code: 'cy.document().trigger(\'keydown\', { key: \'Escape\' })',
      errors: [missing('`key`', add('KeyboardEvent', 'cy.document().trigger(\'keydown\', { eventConstructor: \'KeyboardEvent\', key: \'Escape\' })'))],
    },
    {
      code: 'cy.get(\'[data-cy=cart]\').trigger(\'cart:updated\', { detail: { count: 3 } })',
      errors: [missing('`detail`', add('CustomEvent', 'cy.get(\'[data-cy=cart]\').trigger(\'cart:updated\', { eventConstructor: \'CustomEvent\', detail: { count: 3 } })'))],
    },
    {
      code: 'cy.get(\'.list\').trigger(\'refresh\', { detail: 1 })',
      errors: [missing('`detail`', add('CustomEvent', 'cy.get(\'.list\').trigger(\'refresh\', { eventConstructor: \'CustomEvent\', detail: 1 })'))],
    },
    {
      code: 'cy.get(\'.target\').trigger(\'mousedown\', \'topLeft\', { button: 0 })',
      errors: [missing('`button`', add('MouseEvent', 'cy.get(\'.target\').trigger(\'mousedown\', \'topLeft\', { eventConstructor: \'MouseEvent\', button: 0 })'))],
    },
    {
      code: 'cy.get(\'.target\').trigger(\'mousedown\', 15, 40, { button: 0, force: true })',
      errors: [missing('`button`', add('MouseEvent', 'cy.get(\'.target\').trigger(\'mousedown\', 15, 40, { eventConstructor: \'MouseEvent\', button: 0, force: true })'))],
    },
    {
      code: 'cy.get("canvas").trigger("wheel", { deltaY: 100 })',
      errors: [missing('`deltaY`', add('WheelEvent', 'cy.get("canvas").trigger("wheel", { eventConstructor: "WheelEvent", deltaY: 100 })'))],
    },
    {
      code: 'cy.get(\'canvas\').trigger(`wheel`, { deltaX: 5 })',
      errors: [missing('`deltaX`', add('WheelEvent', 'cy.get(\'canvas\').trigger(`wheel`, { eventConstructor: \'WheelEvent\', deltaX: 5 })'))],
    },
    {
      code: 'cy.get(\'input\').trigger(\'focus\', { relatedTarget: null })',
      errors: [missing('`relatedTarget`', add('FocusEvent', 'cy.get(\'input\').trigger(\'focus\', { eventConstructor: \'FocusEvent\', relatedTarget: null })'))],
    },
    {
      code: 'cy.get(\'input\').trigger(\'input\', { data: \'a\' })',
      errors: [missing('`data`', add('InputEvent', 'cy.get(\'input\').trigger(\'input\', { eventConstructor: \'InputEvent\', data: \'a\' })'))],
    },
    {
      code: 'cy.get(\'input\').trigger(\'compositionend\', { data: \'a\' })',
      errors: [missing('`data`', add('CompositionEvent', 'cy.get(\'input\').trigger(\'compositionend\', { eventConstructor: \'CompositionEvent\', data: \'a\' })'))],
    },
    {
      code: 'cy.get(\'.thumb\').trigger(\'lostpointercapture\', { pointerId: 1 })',
      errors: [missing('`pointerId`', add('PointerEvent', 'cy.get(\'.thumb\').trigger(\'lostpointercapture\', { eventConstructor: \'PointerEvent\', pointerId: 1 })'))],
    },

    // multiline objects keep their layout
    {
      code: `
cy.get('[data-cy=draggable]').trigger('mousedown', {
  button: 0,
  pageX: 100,
  pageY: 100,
})`,
      errors: [missing('`button`, `pageX`, `pageY`', add('MouseEvent', `
cy.get('[data-cy=draggable]').trigger('mousedown', {
  eventConstructor: 'MouseEvent',
  button: 0,
  pageX: 100,
  pageY: 100,
})`))],
    },

    // a shared const object is reported at the call, with no suggestion
    {
      code: `
        const dataTransfer = new DataTransfer()
        const drag = { dataTransfer }
        cy.get('[data-cy=card]').trigger('dragstart', drag)
        cy.get('[data-cy=done-column]').trigger('drop', drag)
      `,
      errors: [missing('`dataTransfer`'), missing('`dataTransfer`')],
    },

    // spreads of const objects are followed
    {
      code: `
        const pointer = { pointerId: 1, pointerType: 'mouse', isPrimary: true }
        cy.get('[data-cy=volume-thumb]').trigger('pointerdown', { ...pointer, clientX: 10 })
      `,
      errors: [missing('`pointerId`, `pointerType`, `isPrimary`, `clientX`', add('PointerEvent', `
        const pointer = { pointerId: 1, pointerType: 'mouse', isPrimary: true }
        cy.get('[data-cy=volume-thumb]').trigger('pointerdown', { eventConstructor: 'PointerEvent', ...pointer, clientX: 10 })
      `))],
    },
    {
      code: `
        const base = { pointerId: 1 }
        const pointer = { ...base, isPrimary: true }
        cy.get('.thumb').trigger('pointermove', pointer)
      `,
      errors: [missing('`pointerId`, `isPrimary`')],
    },
    {
      code: 'cy.get(\'.thumb\').trigger(\'pointermove\', { ...{ pointerId: 1 } })',
      errors: [missing('`pointerId`', add('PointerEvent', 'cy.get(\'.thumb\').trigger(\'pointermove\', { eventConstructor: \'PointerEvent\', ...{ pointerId: 1 } })'))],
    },

    // a const resolved from an outer scope
    {
      code: `
        const options = { button: 1 }
        it('presses the middle button', () => {
          cy.get('.target').trigger('mousedown', options)
        })
      `,
      errors: [missing('`button`')],
    },

    // event name the rule can't map: report, but don't suggest
    {
      code: 'cy.get(\'input\').trigger(\'change\', { target: { value: 1 } })',
      errors: [missing('`target`')],
    },
    {
      code: 'cy.get(\'input\').trigger(eventName, { button: 0 })',
      errors: [missing('`button`')],
    },

    // longer chains
    {
      code: 'cy.get(\'div\').find(\'.foo\').first().trigger(\'mouseup\', { button: 0 })',
      errors: [missing('`button`', add('MouseEvent', 'cy.get(\'div\').find(\'.foo\').first().trigger(\'mouseup\', { eventConstructor: \'MouseEvent\', button: 0 })'))],
    },

    // with ignoreEventInitKeys, other event properties still need a constructor
    {
      code: 'cy.get(\'button\').trigger(\'mousedown\', { bubbles: false, button: 0 })',
      options: [{ ignoreEventInitKeys: true }],
      errors: [missing('`button`', add('MouseEvent', 'cy.get(\'button\').trigger(\'mousedown\', { eventConstructor: \'MouseEvent\', bubbles: false, button: 0 })'))],
    },
  ],
})
