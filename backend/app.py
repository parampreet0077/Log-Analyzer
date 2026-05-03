"""
Log Analyzer Platform — Flask Application
Routes: /, /analyze, /admin, /admin/login, /admin/dashboard, /admin/update, /admin/logout
"""

import os
from datetime import datetime
from flask import (
    Flask, render_template, request, redirect,
    url_for, session, flash, jsonify
)
from werkzeug.utils import secure_filename
from modules.log_analyzer import analyze_logs


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
FRONTEND_DIR = os.path.join(PROJECT_ROOT, "frontend")


def load_env_file(path: str) -> None:
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as env_file:
        for raw_line in env_file:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env_file(os.path.join(BASE_DIR, ".env"))

app = Flask(
    __name__,
    template_folder=os.path.join(FRONTEND_DIR, "templates"),
    static_folder=os.path.join(FRONTEND_DIR, "static"),
    static_url_path="/static",
)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "cybersec_flask_secret")

# ─── Config ──────────────────────────────────────────────────────────────────
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
ALLOWED_EXTENSIONS = {"log", "txt"}
MAX_CONTENT_LENGTH = 2 * 1024 * 1024  # 2 MB

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
app.config["MAX_CONTENT_LENGTH"] = MAX_CONTENT_LENGTH

ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "admin@secure123")

# ─── In-memory admin-editable content ───────────────────────────────────────
admin_content = {
    "about": (
        "LOG ANALYZER PLATFORM is a cybersecurity tool designed to parse and "
        "analyze raw system logs in real time. It detects brute-force attacks, "
        "SQL injection attempts, port scans, failed logins, and suspicious "
        "authentication events using pattern-matching and behavioral analysis. "
        "Built as an educational project to demonstrate how SIEM-like tools work."
    ),
    "contact_email": "admin@loganalyzer.sec",
    "contact_phone": "+1 (555) 0x-CYBER",
    "contact_location": "Cyberspace, Internet",
    "contact_github": "https://github.com/loganalyzer",
}

# ─── Helpers ─────────────────────────────────────────────────────────────────

def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def log_analysis_to_session(result: dict):
    """Append a brief record of this analysis to the session activity log."""
    if "activity_log" not in session:
        session["activity_log"] = []
    record = {
        "time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "total_lines": result["total_lines"],
        "total_suspicious": result["stats"]["total_suspicious"],
        "critical_count": result["stats"]["critical_count"],
    }
    log = session["activity_log"]
    log.insert(0, record)
    session["activity_log"] = log[:5]  # keep only last 5
    session["total_analyses"] = session.get("total_analyses", 0) + 1
    session.modified = True


# ─── Public Routes ────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html", about_text=admin_content["about"])


@app.route("/analyze", methods=["POST"])
def analyze():
    log_text = ""

    # Try uploaded file first
    if "log_file" in request.files:
        f = request.files["log_file"]
        if f and f.filename and allowed_file(f.filename):
            filename = secure_filename(f.filename)
            save_path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
            f.save(save_path)
            try:
                with open(save_path, "r", encoding="utf-8", errors="replace") as fh:
                    log_text = fh.read()
            finally:
                try:
                    os.remove(save_path)
                except OSError:
                    pass
        elif f and f.filename:
            return jsonify({"error": "Only .log and .txt files are allowed."}), 400

    # Fall back to textarea content
    if not log_text:
        log_text = request.form.get("log_text", "")

    if not log_text.strip():
        return jsonify({"error": "No log data provided."}), 400

    result = analyze_logs(log_text)

    # Track in admin session if admin is logged in
    if session.get("admin_logged_in"):
        log_analysis_to_session(result)

    return jsonify(result)


# ─── Admin Routes ─────────────────────────────────────────────────────────────

@app.route("/admin")
def admin():
    if session.get("admin_logged_in"):
        return redirect(url_for("admin_dashboard"))
    return render_template("admin.html", page="login")


@app.route("/admin/login", methods=["POST"])
def admin_login():
    password = request.form.get("password", "")
    if password == ADMIN_PASSWORD:
        session["admin_logged_in"] = True
        session["last_login"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        session.setdefault("total_analyses", 0)
        session.setdefault("activity_log", [])
        return redirect(url_for("admin_dashboard"))
    flash("Invalid password. Access denied.", "error")
    return redirect(url_for("admin"))


@app.route("/admin/dashboard")
def admin_dashboard():
    if not session.get("admin_logged_in"):
        flash("Please log in to access the admin panel.", "error")
        return redirect(url_for("admin"))
    return render_template(
        "admin.html",
        page="dashboard",
        content=admin_content,
        last_login=session.get("last_login", "N/A"),
        total_analyses=session.get("total_analyses", 0),
        activity_log=session.get("activity_log", []),
    )


@app.route("/admin/update", methods=["POST"])
def admin_update():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json(silent=True) or {}

    # Update only keys that exist in our content store
    for key in admin_content:
        if key in data:
            admin_content[key] = data[key]

    return jsonify({"success": True, "updated": list(data.keys())})


@app.route("/admin/logout")
def admin_logout():
    session.clear()
    return redirect(url_for("admin"))


# ─── Content API (for frontend fetch) ────────────────────────────────────────

@app.route("/api/content")
def api_content():
    """Public endpoint for the frontend to fetch admin-editable content."""
    return jsonify(admin_content)


# ─── Entry Point ─────────────────────────────────────────────────────────────

if __name__ == "__main__":
    os.makedirs(UPLOAD_FOLDER, exist_ok=True)
    app.run(
        debug=os.environ.get("FLASK_DEBUG", "true").lower() == "true",
        port=int(os.environ.get("PORT", "5000")),
    )
