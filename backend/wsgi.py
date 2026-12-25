import atexit

from app import create_app
from app.db import close_pool

app = create_app()
atexit.register(close_pool)
