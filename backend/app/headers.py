def register_security_headers(app):
    @app.after_request
    def apply_headers(response):
        response.headers.update({
            "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer",
            "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
            "Cache-Control": "no-store",
            "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
        })
        response.headers.pop("Server", None)
        return response
