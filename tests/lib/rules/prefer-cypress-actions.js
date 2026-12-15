'use strict'

const rule = require('../../../lib/rules/prefer-cypress-actions')
const RuleTester = require('eslint').RuleTester

const ruleTester = new RuleTester()

/**
 * @param {string} action
 * @param {string} event
 * @param {string} output
 */
const actionError = (action, event, output) => ({
  messageId: 'preferAction',
  data: { action, event },
  suggestions: [{ messageId: 'suggestAction', data: { action }, output }],
})

/**
 * @param {string} key
 * @param {string} event
 * @param {string} subject
 * @param {string} [output] omit when no suggestion is offered
 */
const pressError = (key, event, subject, output) => ({
  messageId: 'preferPress',
  data: { key: `Cypress.Keyboard.Keys.${key}`, event, subject },
  suggestions: output === undefined
    ? []
    : [{ messageId: 'suggestPress', data: { key: `Cypress.Keyboard.Keys.${key}` }, output }],
})

ruleTester.run('prefer-cypress-actions', rule, {
  valid: [
    // Event properties: the trigger builds an event an action can't.
    { code: 'cy.get(\'button\').trigger(\'click\', { eventConstructor: \'MouseEvent\', clientX: 10 })' },
    { code: 'cy.get(\'button\').trigger(\'click\', { eventConstructor: \'MouseEvent\' })' },
    { code: 'cy.get(\'button\').trigger(\'click\', { clientX: 10 })' },
    { code: 'cy.get(\'button\').trigger(\'click\', { bubbles: false })' },
    { code: 'cy.get(\'button\').trigger(\'click\', \'topLeft\', { shiftKey: true })' },
    // Options that can't be inspected.
    { code: 'cy.get(\'button\').trigger(\'click\', options)' },
    { code: 'cy.get(\'button\').trigger(\'click\', { ...options })' },
    { code: 'cy.get(\'button\').trigger(\'click\', { [name]: true })' },
    { code: 'cy.get(\'button\').trigger(\'click\', x, y, options)' },
    { code: 'cy.get(\'button\').trigger(\'click\', \'topLeft\', options)' },
    // Event name that isn't a static string.
    { code: 'cy.get(\'button\').trigger(eventName)' },
    { code: 'cy.get(\'button\').trigger(`${eventName}`)' },
    // Not a Cypress chain, or not .trigger().
    { code: '$(\'button\').trigger(\'click\')' },
    { code: 'el.trigger(\'click\')' },
    { code: 'cy.get(\'button\')[\'trigger\'](\'click\')' },
    { code: 'cy.get(\'button\').click()' },
    // Key events cy.press() can't send.
    { code: 'cy.document().trigger(\'keydown\', { key: \'k\', ctrlKey: true })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'Escape\', shiftKey: true })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'Escape\', altKey: true })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'Escape\', metaKey: true })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'k\' })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'F1\' })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'Space\' })' },
    { code: 'cy.document().trigger(\'keydown\', { key })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'Escape\', code: \'Escape\' })' },
    { code: 'cy.document().trigger(\'keydown\', { key: \'Escape\', eventConstructor: \'KeyboardEvent\' })' },
    { code: 'cy.document().trigger(\'keydown\', { keyCode: 27 })' },
    { code: 'cy.document().trigger(\'keydown\')' },
    { code: 'cy.document().trigger(\'keydown\', options)' },
    { code: 'cy.document().trigger(\'keydown\', \'center\', { key: \'Escape\' })' },
    // Key events on an element subject, not the document or window.
    { code: 'cy.get(\'input\').trigger(\'keydown\', { key: \'Escape\' })' },
    { code: 'cy.document().find(\'input\').trigger(\'keydown\', { key: \'Escape\' })' },
    { code: 'cy.wrap(document).trigger(\'keydown\', { key: \'Escape\' })' },
    // Click events on subjects that may not be elements.
    { code: 'cy.document().trigger(\'click\')' },
    { code: 'cy.window().trigger(\'dblclick\')' },
    { code: 'cy.document().trigger(\'contextmenu\', { force: true })' },
    { code: 'cy.wrap(document).trigger(\'click\')' },
    { code: 'cy.wrap(window).trigger(\'dblclick\')' },
    { code: 'cy.wrap(el.ownerDocument).trigger(\'click\')' },
    { code: 'cy.wrap(doc.defaultView).trigger(\'contextmenu\')' },
    { code: 'cy.window().then((win) => cy.wrap(win).trigger(\'click\'))' },
    { code: 'cy.wrap(doc).trigger(\'click\')' },
    { code: 'cy.wrap(el).trigger(\'click\')' },
    { code: 'cy.wrap(Cypress.$(document)).trigger(\'dblclick\')' },
    { code: 'cy.get(\'iframe\').its(\'0.contentDocument\').trigger(\'click\')' },
    { code: 'cy.get(\'a\').then(($a) => $a[0].ownerDocument).trigger(\'click\')' },
    { code: 'cy.document().should(\'exist\').trigger(\'click\')' },
    { code: 'cy.get(\'@win\').trigger(\'click\')' },
    { code: 'cy.get(`@doc`).should(\'exist\').trigger(\'dblclick\')' },
    { code: 'cy.get(`@${name}`).trigger(\'click\')' },
    { code: 'cy.get(\'@\' + name).trigger(\'click\')' },
    { code: 'cy.get(\'@\' + name + \'.all\').trigger(\'contextmenu\')' },
    { code: 'cy.get(\'my-widget\').shadow().trigger(\'click\')' },
    { code: 'cy.window().its(\'document\').trigger(\'click\')' },
    { code: 'cy.document().invoke(\'querySelector\', \'body\').trigger(\'click\')' },
    { code: 'cy.window().then((win) => win.document).trigger(\'click\')' },
    // Positional arguments the actions don't accept.
    { code: 'cy.get(\'a\').trigger(\'click\', \'topLeft\', 5)' },
    { code: 'cy.get(\'a\').trigger(\'click\', 10)' },
    { code: 'cy.get(\'a\').trigger(\'click\', \'top\', \'left\')' },
    // cy.press() only sends a keypress for the space bar.
    { code: 'cy.window().trigger(\'keypress\', { key: \'Enter\' })' },
    { code: 'cy.document().trigger(\'keypress\', { key: \'Escape\' })' },
    { code: 'cy.window().trigger(\'keypress\', { key: \'Tab\' })' },
    { code: 'cy.document().trigger(\'keypress\', { key: \'ArrowUp\' })' },
    // No matching action.
    { code: 'cy.get(\'.thumb\').trigger(\'mousedown\', { button: 0 })' },
    { code: 'cy.get(\'.thumb\').trigger(\'mousedown\')' },
    { code: 'cy.get(\'input\').trigger(\'change\')' },
    { code: 'cy.get(\'input\').trigger(\'input\')' },
  ],

  invalid: [
    {
      code: 'cy.get(\'button\').trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click()')],
    },
    {
      code: 'cy.get(\'button\').trigger(`click`)',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click()')],
    },
    {
      code: 'cy.get(\'button\').trigger(\'click\', { force: true })',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click({ force: true })')],
    },
    {
      code: 'cy.get(\'button\').trigger(\'click\', { animationDistanceThreshold: 5, force: true, log: false, scrollBehavior: \'center\', timeout: 1000, waitForAnimations: false })',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click({ animationDistanceThreshold: 5, force: true, log: false, scrollBehavior: \'center\', timeout: 1000, waitForAnimations: false })')],
    },
    {
      code: 'cy.get(\'button\').trigger(\'click\', { \'force\': true })',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click({ \'force\': true })')],
    },
    {
      code: 'cy.get(\'button\').trigger(\'click\', {})',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click({})')],
    },
    {
      code: 'cy.get(\'button\').trigger(\'click\', \'topLeft\')',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click(\'topLeft\')')],
    },
    {
      code: 'cy.get(\'button\').trigger(\'click\', \'topLeft\', { force: true })',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click(\'topLeft\', { force: true })')],
    },
    {
      code: 'cy.get(\'button\').trigger(\'click\', 15, -40, { timeout: 500 })',
      errors: [actionError('click', 'click', 'cy.get(\'button\').click(15, -40, { timeout: 500 })')],
    },
    {
      // Element subjects.
      code: 'cy.wrap($el).trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.wrap($el).click()')],
    },
    {
      code: 'cy.contains(\'Save\').should(\'be.visible\').as(\'save\').trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.contains(\'Save\').should(\'be.visible\').as(\'save\').click()')],
    },
    {
      code: 'cy.focused().trigger(\'contextmenu\')',
      errors: [actionError('rightclick', 'contextmenu', 'cy.focused().rightclick()')],
    },
    {
      code: 'cy.document().find(\'button\').trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.document().find(\'button\').click()')],
    },
    {
      // Comments and formatting are kept.
      code: 'cy.get(\'a\').trigger(\'click\', /* hidden overlay */ { force: true })',
      errors: [actionError('click', 'click', 'cy.get(\'a\').click(/* hidden overlay */ { force: true })')],
    },
    {
      code: 'cy.get(\'a\').trigger(\n  \'click\', // the link\n  \'center\',\n)',
      errors: [actionError('click', 'click', 'cy.get(\'a\').click(\n  // the link\n  \'center\',\n)')],
    },
    {
      code: 'cy.get(\'a\').trigger((\'click\'))',
      errors: [actionError('click', 'click', 'cy.get(\'a\').click()')],
    },
    {
      code: 'cy.get(\'a\').trigger(((\'click\')), { force: true })',
      errors: [actionError('click', 'click', 'cy.get(\'a\').click({ force: true })')],
    },
    {
      code: 'cy.get(\'a\')?.trigger?.((\'click\'), \'center\')',
      errors: [actionError('click', 'click', 'cy.get(\'a\')?.click?.(\'center\')')],
    },
    {
      code: 'cy.get(`[data-cy=${name}]`).trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.get(`[data-cy=${name}]`).click()')],
    },
    {
      code: 'cy.get(\'#\' + id).trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.get(\'#\' + id).click()')],
    },
    {
      // A selector that isn't an alias.
      code: 'cy.get(selector).trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.get(selector).click()')],
    },
    {
      code: 'cy.get(\'my-widget\').shadow().find(\'button\').trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.get(\'my-widget\').shadow().find(\'button\').click()')],
    },
    {
      code: 'cy.get(\'a\').trigger(\'click\',)',
      errors: [actionError('click', 'click', 'cy.get(\'a\').click()')],
    },
    {
      code: 'cy.get(\'a\')?.trigger(\'click\')',
      errors: [actionError('click', 'click', 'cy.get(\'a\')?.click()')],
    },
    {
      code: 'cy.get(\'li\').trigger(\'dblclick\')',
      errors: [actionError('dblclick', 'dblclick', 'cy.get(\'li\').dblclick()')],
    },
    {
      code: 'cy.get(\'li\').trigger(\'contextmenu\')',
      errors: [actionError('rightclick', 'contextmenu', 'cy.get(\'li\').rightclick()')],
    },
    {
      code: 'cy.get(\'li\').trigger(\'contextmenu\', \'bottom\', { log: false })',
      errors: [actionError('rightclick', 'contextmenu', 'cy.get(\'li\').rightclick(\'bottom\', { log: false })')],
    },
    {
      // The chain before the trigger, and after it, is kept.
      code: 'cy.get(\'ul\').find(\'li\').first().trigger(\'click\').should(\'have.class\', \'active\')',
      errors: [actionError('click', 'click', 'cy.get(\'ul\').find(\'li\').first().click().should(\'have.class\', \'active\')')],
    },
    {
      code: 'cy.document().trigger(\'keydown\', { key: \'Escape\' })',
      errors: [pressError('ESC', 'keydown', 'document', 'cy.press(Cypress.Keyboard.Keys.ESC)')],
    },
    {
      code: 'cy.document().trigger(\'keyup\', { key: \'Tab\' })',
      errors: [pressError('TAB', 'keyup', 'document', 'cy.press(Cypress.Keyboard.Keys.TAB)')],
    },
    {
      code: 'cy.window().trigger(\'keydown\', { key: \'Enter\' })',
      errors: [pressError('ENTER', 'keydown', 'window', 'cy.press(Cypress.Keyboard.Keys.ENTER)')],
    },
    {
      code: 'cy.document().trigger(\'keypress\', { key: \' \' })',
      errors: [pressError('SPACE', 'keypress', 'document', 'cy.press(Cypress.Keyboard.Keys.SPACE)')],
    },
    {
      code: 'cy.document().trigger(\'keydown\', { key: \' \' })',
      errors: [pressError('SPACE', 'keydown', 'document', 'cy.press(Cypress.Keyboard.Keys.SPACE)')],
    },
    {
      code: 'cy.document().trigger(\'keydown\', { \'key\': `ArrowDown` })',
      errors: [pressError('DOWN', 'keydown', 'document', 'cy.press(Cypress.Keyboard.Keys.DOWN)')],
    },
    {
      // Only log and timeout carry over to cy.press().
      code: 'cy.document().trigger(\'keydown\', { key: \'Escape\', log: false, timeout: 500, force: true })',
      errors: [pressError('ESC', 'keydown', 'document', 'cy.press(Cypress.Keyboard.Keys.ESC, { log: false, timeout: 500 })')],
    },
    {
      // Not the end of its chain: reported, without a suggestion.
      code: 'cy.document().trigger(\'keydown\', { key: \'Escape\' }).should(\'exist\')',
      errors: [pressError('ESC', 'keydown', 'document')],
    },
    {
      // The suggestion would drop the options passed to cy.window().
      code: 'cy.window({ timeout: 20000 }).trigger(\'keydown\', { key: \'Escape\' })',
      errors: [pressError('ESC', 'keydown', 'window')],
    },
    {
      // The suggestion would drop the comment.
      code: 'cy.document() // close the modal\n  .trigger(\'keydown\', { key: \'Escape\' })',
      errors: [pressError('ESC', 'keydown', 'document')],
    },
    {
      code: 'const result = cy.document().trigger(\'keydown\', { key: \'Escape\' })',
      errors: [pressError('ESC', 'keydown', 'document')],
    },
  ],
})
