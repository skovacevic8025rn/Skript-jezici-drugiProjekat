// Poruke za sve kodove grešaka iz API dokumentacije, na jednom mestu
const MESSAGES: Record<string, string> = {
  DUPLICATE_USERNAME: 'This username is already taken.',
  BAD_PICTURE_DATA: 'The drawing is not in a valid format.',
  LOGGED_IN: 'You are already logged in.',
  INCORRECT_CREDENTIALS: 'Incorrect username or password.',
  INVALID_DATA: 'The entered data is not valid.',
  NO_SUCH_ENTITY: 'The requested drawing does not exist.',
  NOT_YOURS: 'You can only change your own drawings.',
  NOT_AUTHENTICATED: 'You must be logged in to do that.',
  INTERNAL_ERROR: 'Server error. Please try again later.',
}

// Pretvara grešku (kod koji je bacio api/*.ts) u poruku za korisnika
export function errorMessage(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  // fetch baca TypeError kad server nije dostupan (nema interneta...)
  if (e instanceof TypeError) return 'Cannot reach the server. Check your connection.'
  const code = e instanceof Error ? e.message : ''
  return MESSAGES[code] ?? fallback
}