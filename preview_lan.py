"""Launch the current Windows LAN preview with isolated demo data."""
from pathlib import Path
import os
import socket
import subprocess
import tempfile
import time
import urllib.request
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
SERVER = ROOT / "server"
API = "http://127.0.0.1:18481"
client = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def reachable(origin):
    try:
        with client.open(origin + "/api/tarot/guide", timeout=3) as response:
            return response.status == 200
    except OSError:
        return False


def wait_for(service, origin):
    for _ in range(90):
        if service.poll() is not None:
            raise RuntimeError("Service exited: " + origin)
        if reachable(origin):
            return
        time.sleep(1)
    raise TimeoutError(origin)


def start():
    # Only use the home subnet selected for this preview. Never bind to public interfaces.
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.connect(("192.168.31.1", 80))
        ip = sock.getsockname()[0]
    if not ip.startswith("192.168.31."):
        raise RuntimeError("Please reconnect to the home Wi-Fi (192.168.31.x).")
    origin = f"http://{ip}:3100"
    url = origin + "/zh-Hans"
    if reachable(origin):
        print("Already running:", url)
        return
    for host, port in [(ip, 3100), ("127.0.0.1", 18481)]:
        with socket.socket() as check:
            check.bind((host, port))
    os.environ.update(NEXT_TELEMETRY_DISABLED="1", OTEL_SDK_DISABLED="true",
                      APPLICATIONINSIGHTS_AGENT_ENABLED="false", API_ORIGIN=API,
                      NEXT_PUBLIC_STAGE="M4", NEXT_PUBLIC_READER_PILOT="true")
    report = next((SERVER / "target/surefire-reports").glob("*ApiFlowTest.xml"), None)
    if not report:
        raise RuntimeError("Run the server Maven tests first.")
    cp = ET.parse(report).find('.//property[@name="java.class.path"]').get("value").split(";")
    if Path(cp[0]).name != "test-classes" or not all(Path(p).exists() for p in cp[1:]):
        raise RuntimeError("Rebuild the server with Maven test on this machine.")
    next_bin = ["node", "node_modules/next/dist/bin/next"]
    manifest = WEB / ".next/routes-manifest.json"
    if not manifest.exists() or API not in manifest.read_text("utf8"):
        subprocess.run(next_bin + ["build"], cwd=WEB, check=True)
    processes = []
    with tempfile.TemporaryDirectory() as tmp:
        args = Path(tmp) / "preview.args"
        args.write_text('-cp "' + ";".join(cp[1:]).replace(chr(92), "/") + '"\n', encoding="utf8")
        try:
            api = subprocess.Popen(["java", "@" + str(args), "com.soulatlys.ServerApplication",
                "--spring.profiles.active=dev,h2", "--server.address=127.0.0.1", "--server.port=18481",
                "--app.stage=4", "--app.jobs=false", "--spring.h2.console.enabled=false",
                "--STRIPE_SECRET_KEY=", "--OPENAI_API_KEY=", "--app.expose-dev-code=true",
                "--RESEND_API_KEY=", "--AUTH_EMAIL_FROM=", "--AUTH_WEB_ORIGIN=",
                "--GOOGLE_CLIENT_SECRET=", "--APPLE_CLIENT_SECRET=",
                "--spring.datasource.url=jdbc:h2:mem:lan;MODE=MySQL;DATABASE_TO_LOWER=TRUE;NON_KEYWORDS=VALUE;DB_CLOSE_DELAY=-1"], cwd=SERVER)
            processes.append(api)
            wait_for(api, API)
            web = subprocess.Popen(next_bin + ["start", "-H", ip, "-p", "3100"], cwd=WEB)
            processes.append(web)
            wait_for(web, origin)
            print("Demo only. Keep this window open. Ctrl+C to stop.\n" + url)
            while all(p.poll() is None for p in processes):
                time.sleep(1)
        except KeyboardInterrupt:
            pass
        finally:
            for p in reversed(processes):
                if p.poll() is None:
                    p.terminate()
                    p.wait(timeout=10)


if __name__ == "__main__":
    start()
