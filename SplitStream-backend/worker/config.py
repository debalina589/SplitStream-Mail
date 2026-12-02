import os
import socket
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/splitstream")
RABBIT_URL = os.getenv("RABBIT_URL", "amqp://guest:guest@localhost:5672")
RABBIT_MGMT_URL = os.getenv("RABBIT_MGMT_URL", "http://localhost:15672")
RABBIT_MGMT_USER = os.getenv("RABBIT_MGMT_USER", "guest")
RABBIT_MGMT_PASS = os.getenv("RABBIT_MGMT_PASS", "guest")

PREDICTOR = os.getenv("PREDICTOR", "stub")
MODEL_DIR = os.getenv("MODEL_DIR", "./ml/artifacts")
MAX_ATTEMPTS = int(os.getenv("MAX_ATTEMPTS", "3"))
JOB_LEASE_SECONDS = int(os.getenv("JOB_LEASE_SECONDS", "120"))

HOSTNAME = socket.gethostname()
PID = os.getpid()
