const logger = require('./logger')

// Stable codes sent to the admin next to the (unchanged) error message, so it can translate them.
// Each group of routes declares its codes in its own file of ./errorCodes/
// { group: [codes] } -> { CODE: 'CODE' }; a code declared by two groups is a mistake
function buildCatalog(groups) {
  const owner = {}
  for (const [group, codes] of Object.entries(groups)) {
    for (const code of codes) {
      if (owner[code] && owner[code] !== group) {
        throw new Error(`Error code ${code} is declared in both ${owner[code]} and ${group}`)
      }
      owner[code] = group
    }
  }
  return Object.fromEntries(Object.keys(owner).map((code) => [code, code]))
}

const ERROR_CODES = Object.freeze(
  buildCatalog({
    common: require('./errorCodes/common'),
    web: require('./errorCodes/web'),
    apistats: require('./errorCodes/apistats'),
    admin: require('./errorCodes/admin'),
    accounts: require('./errorCodes/accounts')
  })
)

// A code missing from the catalog fails tests, but never a request in production
function checkCode(code) {
  if (ERROR_CODES[code]) {
    return
  }
  const message = `Unknown error code: ${code} (add it to src/utils/errorCodes/)`
  if (process.env.NODE_ENV === 'test') {
    throw new Error(message)
  }
  logger.warn(message)
}

class CodedError extends Error {
  constructor(code, message, params, status) {
    super(message)
    checkCode(code)
    this.name = 'CodedError'
    this.code = code
    if (params) {
      this.params = params
    }
    if (status) {
      this.status = status
    }
  }
}

/**
 * Error response body: `error` and `message` carry the text as before, plus `code` (and
 * `params`) when the error is a CodedError or a fallback code is given.
 * @param {Error|string} error
 * @param {{ code: string, params?: object }} [fallback] code for an error that has none
 */
function errorBody(error, fallback) {
  const text = error?.message ?? String(error)
  const body = { error: text, message: text }
  const coded = error instanceof CodedError ? error : fallback
  if (coded?.code) {
    if (coded === fallback) {
      checkCode(coded.code)
    }
    body.code = coded.code
    if (coded.params) {
      body.params = coded.params
    }
  }
  return body
}

/**
 * Adds `code` (and `params`) to an existing response body, keeping its shape and fields.
 * @param {object} body e.g. { error }, { success: false, message }, { error, message }
 * @param {CodedError|Error|string} codeOrError a code, or an error carrying one (else body as is)
 * @param {object} [params] params for a string code
 */
function withCode(body, codeOrError, params) {
  let code = codeOrError
  if (typeof codeOrError === 'string') {
    checkCode(code)
  } else if (codeOrError instanceof CodedError) {
    ;({ code } = codeOrError)
    params = codeOrError.params ?? params
  } else {
    return body
  }
  return params ? { ...body, code, params } : { ...body, code }
}

module.exports = { CodedError, errorBody, withCode, buildCatalog, ERROR_CODES }
