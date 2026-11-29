/** Limits shared by the forms and the server, kept apart from the schemas so pages that only need
 * a number (the picture link check) do not bring zod into the browser */

/** The longest description a category or nomination can have, a picture link included */
export const MAX_DESCRIPTION = 500;
