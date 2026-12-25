import logging
import smtplib
import ssl
from email.message import EmailMessage

log = logging.getLogger("mailer")


def send_reset_code(settings, to_address, full_name, code, minutes):
    if not settings.gmail_address or not settings.gmail_app_password:
        log.error("Gmail credentials are not configured")
        return False

    message = EmailMessage()
    message["Subject"] = "University Grade Calculation - Account recovery code"
    message["From"] = settings.gmail_address
    message["To"] = to_address
    message.set_content(
        f"Hello {full_name},\n\n"
        f"Your account recovery code is: {code}\n\n"
        f"This code expires in {minutes} minutes. "
        "If you did not request a password reset, you can safely ignore this email.\n"
    )

    try:
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=20) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(settings.gmail_address, settings.gmail_app_password)
            smtp.send_message(message)
        return True
    except (smtplib.SMTPException, OSError):
        log.exception("Failed to send recovery email")
        return False
