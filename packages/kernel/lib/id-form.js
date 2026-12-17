'use strict';

/* The id form shared by eventline's @id and every namespace: lowercase letters, digits and -, starting with a letter, at most 64 characters.
 * It requires nothing, so eventline's browser bundle can reach it without the rest of the kernel.
 */
const ID = /^[a-z][a-z0-9-]{0,63}$/;
const isId = (s) => typeof s === 'string' && ID.test(s);

module.exports = { ID, isId };
