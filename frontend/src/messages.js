const TEXT = {
  network: "Cannot reach the server. Check your connection and try again.",
  config_missing: "The app is missing its server address. Please contact the developer.",
  invalid_credentials: "Email or password is incorrect.",
  account_locked: "Too many failed attempts. Try again later or reset your password.",
  email_taken: "An account with this email already exists.",
  invalid_or_expired_code: "The recovery code is invalid or has expired.",
  rate_limited: "Too many requests. Please wait a moment and try again.",
  unauthorized: "Your session has ended. Please log in again.",
  validation_failed: "Please check the highlighted fields.",
  invalid_target: "Target GWA must be between 1.00 and 5.00.",
  invalid_body: "The request could not be read. Please try again.",
  unsupported_media_type: "The request format is not supported.",
  not_found: "That item could not be found.",
  server_error: "Something went wrong on the server. Please try again.",
};

export function errorText(code) {
  return TEXT[code] || TEXT.server_error;
}

export function passwordChecks(password) {
  return [
    { label: "At least 8 characters", ok: password.length >= 8 && password.length <= 128 },
    { label: "An uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "A lowercase letter", ok: /[a-z]/.test(password) },
    { label: "A number", ok: /\d/.test(password) },
    { label: "A special character", ok: /[^\w\s]/.test(password) },
  ];
}

export function passwordIsStrong(password) {
  return passwordChecks(password).every((check) => check.ok);
}
