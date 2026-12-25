import logging
import os

import requests

log = logging.getLogger("mailer")

RESEND_URL = "https://api.resend.com/emails"


def send_reset_code(settings, to_address, full_name, code, minutes):
    api_key = os.environ.get("RESEND_API_KEY", "").strip()
    sender = os.environ.get("MAIL_FROM", "onboarding@resend.dev").strip()
    if not api_key:
        log.error("RESEND_API_KEY is not configured")
        return False

    body = (
        f"Hello {full_name},\n\n"
        f"Your account recovery code is: {code}\n\n"
        f"This code expires in {minutes} minutes. "
        "If you did not request a password reset, you can safely ignore this email.\n"
    )

    try:
        response = requests.post(
            RESEND_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": f"University Grade Calculation <{sender}>",
                "to": [to_address],
                "subject": "University Grade Calculation - Account recovery code",
                "text": body,
            },
            timeout=15,
        )
        if response.status_code >= 300:
            log.error("Resend rejected the email: %s %s", response.status_code, response.text[:200])
            return False
        return True
    except requests.RequestException:
        log.exception("Failed to reach Resend")
        return False
