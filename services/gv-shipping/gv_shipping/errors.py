class AppError(Exception):
    status = 400
    code = "error"

    def __init__(self, message, code=None, status=None, **extra):
        super().__init__(message)
        self.message = message
        if code:
            self.code = code
        if status:
            self.status = status
        self.extra = extra

    def to_dict(self):
        return {"error": self.code, "message": self.message, **self.extra}


class Invalid(AppError):
    status, code = 422, "invalid"


class NotFound(AppError):
    status, code = 404, "not_found"


class Conflict(AppError):
    status, code = 409, "conflict"


class Unauthorized(AppError):
    status, code = 401, "unauthorized"


class Forbidden(AppError):
    status, code = 403, "forbidden"


class ApprovalRequired(AppError):
    status, code = 403, "approval_required"


class CarrierNotConfigured(AppError):
    status, code = 503, "carrier_not_configured"


class CarrierError(AppError):
    status, code = 502, "carrier_error"

    def __init__(self, message, retryable=False, **extra):
        super().__init__(message, **extra)
        self.retryable = retryable
