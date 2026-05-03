"""
Log Analyzer Core Detection Engine
Detects: Failed Logins, Brute Force, Suspicious Logins, SQL Injection, Port Scans
"""

import re
from collections import defaultdict


# IPs considered safe/internal
KNOWN_SAFE_IPS = {
    "127.0.0.1", "::1",
    "192.168.0.1", "192.168.0.2", "192.168.1.1", "192.168.1.2",
    "192.168.1.50", "192.168.1.100", "10.0.0.1", "10.0.0.5",
}

IP_REGEX = re.compile(r'\b(?:\d{1,3}\.){3}\d{1,3}\b')
TIMESTAMP_REGEX = re.compile(
    r'(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\b'
    r'|\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\b'
    r'|\b\d{2}/\w+/\d{4}:\d{2}:\d{2}:\d{2}\b)'
)

# Rule A — Failed Login patterns
FAILED_LOGIN_PATTERNS = re.compile(
    r'failed password|authentication failure|invalid user|login failed|access denied',
    re.IGNORECASE
)

# Rule C — Successful/Suspicious login patterns
SUCCESSFUL_LOGIN_PATTERNS = re.compile(
    r'accepted password|session opened|logged in',
    re.IGNORECASE
)

# Rule D — SQL Injection patterns
SQL_INJECTION_PATTERNS = re.compile(
    r'SELECT.+FROM|UNION\s+SELECT|DROP\s+TABLE|--\s*$|\'.*OR.*\'|1=1',
    re.IGNORECASE
)

# Rule E — Port Scan / flood patterns
PORT_SCAN_PATTERNS = re.compile(
    r'port scan|SYN flood|SYN_RECV|\bSYN\b',
    re.IGNORECASE
)

# Multiple ports in same line (port scan signature)
MULTIPLE_PORTS_REGEX = re.compile(r'\bport\s+\d+\b', re.IGNORECASE)


def _extract_ip(line: str):
    match = IP_REGEX.search(line)
    return match.group(0) if match else None


def _extract_timestamp(line: str):
    match = TIMESTAMP_REGEX.search(line)
    return match.group(0) if match else None


def _is_private_ip(ip: str) -> bool:
    if not ip:
        return False
    if ip in KNOWN_SAFE_IPS:
        return True
    # 192.168.x.x range
    if ip.startswith("192.168."):
        return True
    # 10.x.x.x range
    if ip.startswith("10."):
        return True
    # 172.16-31.x.x range
    parts = ip.split(".")
    if len(parts) == 4 and parts[0] == "172":
        try:
            second = int(parts[1])
            if 16 <= second <= 31:
                return True
        except ValueError:
            pass
    return False


def analyze_logs(log_data: str) -> dict:
    """
    Main analysis function.
    Returns structured dict with suspicious_events, normal_events, and stats.
    """
    lines = log_data.splitlines()
    total_lines = len(lines)

    # First pass — gather per-line data & count failed logins per IP
    ip_failed_count = defaultdict(int)
    line_data = []  # list of dicts per line

    for idx, raw_line in enumerate(lines, start=1):
        line = raw_line.strip()
        if not line:
            line_data.append(None)
            continue

        ip = _extract_ip(line)
        timestamp = _extract_timestamp(line)

        # Detect rule matches
        is_failed_login = bool(FAILED_LOGIN_PATTERNS.search(line))
        is_successful_login = bool(SUCCESSFUL_LOGIN_PATTERNS.search(line))
        is_sql_injection = bool(SQL_INJECTION_PATTERNS.search(line))
        port_count = len(MULTIPLE_PORTS_REGEX.findall(line))
        is_port_scan = bool(PORT_SCAN_PATTERNS.search(line)) or port_count >= 3

        if is_failed_login and ip:
            ip_failed_count[ip] += 1

        line_data.append({
            "line_number": idx,
            "raw_log": raw_line,
            "ip": ip,
            "timestamp": timestamp,
            "is_failed_login": is_failed_login,
            "is_successful_login": is_successful_login,
            "is_sql_injection": is_sql_injection,
            "is_port_scan": is_port_scan,
        })

    # Determine brute-force IPs (> 5 failed attempts)
    brute_force_ips = [ip for ip, count in ip_failed_count.items() if count > 5]

    # Second pass — classify each line
    suspicious_events = []
    normal_events = []

    for entry in line_data:
        if entry is None:
            continue

        ip = entry["ip"]
        attack_type = None
        severity = None

        # Rule B — Brute Force (overrides Rule A for that IP)
        if ip and ip in brute_force_ips and entry["is_failed_login"]:
            attack_type = "Brute Force Attack"
            severity = "critical"

        # Rule D — SQL Injection (high priority)
        elif entry["is_sql_injection"]:
            attack_type = "SQL Injection Attempt"
            severity = "critical"

        # Rule E — Port Scan
        elif entry["is_port_scan"]:
            attack_type = "Port Scan"
            severity = "high"

        # Rule A — Failed Login
        elif entry["is_failed_login"]:
            attack_type = "Failed Login"
            severity = "medium"

        # Rule C — Suspicious successful login
        elif entry["is_successful_login"]:
            if not _is_private_ip(ip):
                attack_type = "Suspicious Login"
                severity = "high"

        # Rule F — Normal activity
        if attack_type is None:
            event = {
                "line_number": entry["line_number"],
                "raw_log": entry["raw_log"],
                "ip": entry["ip"],
                "attack_type": "Normal",
                "severity": "safe",
                "timestamp": entry["timestamp"],
            }
            normal_events.append(event)
        else:
            event = {
                "line_number": entry["line_number"],
                "raw_log": entry["raw_log"],
                "ip": entry["ip"],
                "attack_type": attack_type,
                "severity": severity,
                "timestamp": entry["timestamp"],
            }
            suspicious_events.append(event)

    # Stats
    critical_count = sum(1 for e in suspicious_events if e["severity"] == "critical")
    high_count = sum(1 for e in suspicious_events if e["severity"] == "high")
    medium_count = sum(1 for e in suspicious_events if e["severity"] == "medium")

    # Top offender IP (most total suspicious appearances)
    ip_event_count = defaultdict(int)
    for e in suspicious_events:
        if e["ip"]:
            ip_event_count[e["ip"]] += 1
    top_offender_ip = max(ip_event_count, key=ip_event_count.get) if ip_event_count else None

    return {
        "total_lines": total_lines,
        "suspicious_events": suspicious_events,
        "normal_events": normal_events,
        "stats": {
            "total_suspicious": len(suspicious_events),
            "total_normal": len(normal_events),
            "brute_force_ips": brute_force_ips,
            "top_offender_ip": top_offender_ip,
            "critical_count": critical_count,
            "high_count": high_count,
            "medium_count": medium_count,
        },
    }
