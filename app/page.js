"use client";

import { useEffect, useRef, useState } from "react";

const LOCATIONS = ["Minneapolis", "Chicago", "Denver", "Austin"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const STATUSES = ["New", "In Progress", "Complete"];

const emptyForm = {
  requester_name: "",
  location: "",
  description: "",
  priority: "",
};

function formatDate(value) {
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const DESCRIPTION_LIMIT = 60;
const TOAST_DURATION = 5000;

const emptyFilters = {
  search: "",
  location: "",
  priority: "",
  status: "",
};

// Shortens long text at a word break where possible.
function truncate(text) {
  const cut = text.slice(0, DESCRIPTION_LIMIT);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trimEnd() + "…";
}

function matchesFilters(request, filters) {
  const search = filters.search.trim().toLowerCase();
  const searchable = [
    request.requester_name,
    request.location,
    request.description,
  ]
    .join(" ")
    .toLowerCase();

  return (
    searchable.includes(search) &&
    (!filters.location || request.location === filters.location) &&
    (!filters.priority || request.priority === filters.priority) &&
    (!filters.status || request.status === filters.status)
  );
}

// "In Progress" -> "in-progress", for use in class names.
function slug(value) {
  return String(value).toLowerCase().replaceAll(" ", "-");
}

const ICON_PATHS = {
  inbox: "M3 13h5l1.5 3h5L16 13h5M5.5 5h13L21 13v6H3v-6z",
  alert: "M12 4 2.5 20h19zM12 10v4.5M12 17.2v.1",
  check: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.2l2.8 2.8L16 9.5",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5",
  download: "M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4 20h16",
  close: "M6 6l12 12M18 6 6 18",
  building: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19",
};

function Icon({ name, className = "" }) {
  return (
    <svg
      className={"icon " + className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

function Tile({ label, value, icon, tone }) {
  return (
    <div className={"tile tile-" + tone}>
      <div>
        <span className="tile-label">{label}</span>
        <span className="tile-value">{value}</span>
      </div>
      <span className="tile-icon">
        <Icon name={icon} />
      </span>
    </div>
  );
}

function Description({ text }) {
  const [expanded, setExpanded] = useState(false);

  if (!text || text.length <= DESCRIPTION_LIMIT) {
    return text;
  }

  return (
    <button
      type="button"
      className="description-toggle"
      aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}
    >
      {expanded ? text : truncate(text)}{" "}
      <span className="description-hint">{expanded ? "Less" : "More"}</span>
    </button>
  );
}

function toggleTheme() {
  const root = document.documentElement;
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch (error) {
    // Storage can be blocked. The theme still changes for this visit.
  }
}

export default function HomePage() {
  const [summary, setSummary] = useState(null);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadState, setLoadState] = useState("loading");
  const [filters, setFilters] = useState(emptyFilters);
  const [toasts, setToasts] = useState([]);
  const nextToastId = useRef(1);

  function dismissToast(id) {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }

  // Errors stay until dismissed, so they can't be missed.
  function showToast(kind, text) {
    const id = nextToastId.current++;
    setToasts((current) => [...current.slice(-2), { id, kind, text }]);
    if (kind === "success") {
      setTimeout(() => dismissToast(id), TOAST_DURATION);
    }
  }

  async function loadSummary() {
    try {
      const response = await fetch("/api/summary");
      if (!response.ok) {
        throw new Error("Could not load summary");
      }
      const data = await response.json();
      setSummary(data);
    } catch (error) {
      setSummary(null);
    }
  }

  async function loadRequests() {
    try {
      const response = await fetch("/api/requests");
      if (!response.ok) {
        throw new Error("Could not load requests");
      }
      const data = await response.json();
      setRequests(data.requests || []);
      setLoadState("ready");
    } catch (error) {
      setRequests([]);
      setLoadState("error");
    }
  }

  useEffect(() => {
    loadSummary();
    loadRequests();
  }, []);

  function handleFieldChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error || "Something went wrong. Please try again.");
        return;
      }

      setForm(emptyForm);
      showToast("success", "Request submitted.");
      await Promise.all([loadRequests(), loadSummary()]);
    } catch (error) {
      setMessage("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id, status) {
    // Show the new status right away. The reload below corrects it on failure.
    setRequests((current) =>
      current.map((request) =>
        request.id === id ? { ...request, status } : request
      )
    );

    try {
      const response = await fetch("/api/requests/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        const data = await response.json();
        showToast("error", data.error || "Could not update that status.");
      } else {
        showToast("success", "Status changed to " + status + ".");
      }
    } catch (error) {
      showToast("error", "Could not reach the server. Please try again.");
    }

    await Promise.all([loadRequests(), loadSummary()]);
  }

  function handleFilterChange(event) {
    const { name, value } = event.target;
    setFilters({ ...filters, [name]: value });
  }

  const visibleRequests = requests.filter((request) =>
    matchesFilters(request, filters)
  );
  const filtersActive = Object.values(filters).some((value) => value !== "");

  function tileValue(key) {
    if (!summary) {
      return "–";
    }
    return summary[key];
  }

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <span className="brand-mark">
            <Icon name="building" />
          </span>
          <div className="brand-text">
            <h1>Morrowlane Service Request Portal</h1>
            <p>Submit and track workplace service requests</p>
          </div>
          <button
            type="button"
            className="theme-toggle"
            aria-label="Switch between light and dark theme"
            title="Switch theme"
            onClick={toggleTheme}
          >
            <Icon name="moon" className="icon-moon" />
            <Icon name="sun" className="icon-sun" />
          </button>
        </div>
      </header>

      <main className="page">
        <section className="tiles" aria-label="Summary">
          <Tile
            label="Open requests"
            value={tileValue("open_requests")}
            icon="inbox"
            tone="open"
          />
          <Tile
            label="Urgent open"
            value={tileValue("urgent_open")}
            icon="alert"
            tone={summary?.urgent_open > 0 ? "urgent" : "neutral"}
          />
          <Tile
            label="Completed this month"
            value={tileValue("completed_this_month")}
            icon="check"
            tone="complete"
          />
        </section>

        <section className="card">
          <h2>New request</h2>
          <form className="request-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="requester_name">Requester name</label>
              <input
                id="requester_name"
                name="requester_name"
                type="text"
                value={form.requester_name}
                onChange={handleFieldChange}
              />
            </div>

            <div className="field">
              <label htmlFor="location">Location</label>
              <select
                id="location"
                name="location"
                value={form.location}
                onChange={handleFieldChange}
              >
                <option value="">Select a location</option>
                {LOCATIONS.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="priority">Priority</label>
              <select
                id="priority"
                name="priority"
                value={form.priority}
                onChange={handleFieldChange}
              >
                <option value="">Select a priority</option>
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field-wide">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                rows={3}
                maxLength={500}
                aria-describedby="description-count"
                value={form.description}
                onChange={handleFieldChange}
              />
              <span
                id="description-count"
                className={
                  "hint" + (form.description.length >= 450 ? " hint-near" : "")
                }
              >
                {form.description.length}/500 characters
              </span>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={submitting}
              >
                {submitting ? "Submitting…" : "Submit request"}
              </button>
              {message ? (
                <span className="form-error" role="alert">
                  {message}
                </span>
              ) : null}
            </div>
          </form>
        </section>

        <section className="card">
          <div className="table-header">
            <h2>Requests</h2>
            <a
              className="button button-secondary"
              href="/api/export"
              title="Downloads every request, whatever filters are set"
            >
              <Icon name="download" />
              Export CSV
            </a>
          </div>

          <div className="filters" role="search" aria-label="Filter requests">
            <div className="search-box">
              <Icon name="search" />
              <input
                type="search"
                name="search"
                aria-label="Search requests"
                placeholder="Search requests"
                value={filters.search}
                onChange={handleFilterChange}
              />
            </div>
            <select
              name="location"
              aria-label="Filter by location"
              value={filters.location}
              onChange={handleFilterChange}
            >
              <option value="">All locations</option>
              {LOCATIONS.map((location) => (
                <option key={location} value={location}>
                  {location}
                </option>
              ))}
            </select>
            <select
              name="priority"
              aria-label="Filter by priority"
              value={filters.priority}
              onChange={handleFilterChange}
            >
              <option value="">All priorities</option>
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
            <div className="pills" role="group" aria-label="Filter by status">
              {["", ...STATUSES].map((status) => (
                <button
                  key={status}
                  type="button"
                  className="pill"
                  aria-pressed={filters.status === status}
                  onClick={() => setFilters({ ...filters, status })}
                >
                  {status || "All"}
                </button>
              ))}
            </div>
          </div>

          <div className="results-bar">
            <span aria-live="polite">
              Showing {visibleRequests.length} of {requests.length}
            </span>
            <button
              type="button"
              className="reset-button"
              disabled={!filtersActive}
              onClick={() => setFilters(emptyFilters)}
            >
              Reset
            </button>
          </div>

          {visibleRequests.length === 0 ? (
            <p className="empty-state">
              {loadState === "loading"
                ? "Loading requests…"
                : loadState === "error"
                  ? "Could not load requests. Refresh the page to try again."
                  : requests.length === 0
                    ? "No requests to show yet."
                    : "No requests match these filters."}
            </p>
          ) : (
            <table className="requests-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Requester</th>
                  <th>Location</th>
                  <th>Description</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRequests.map((request) => (
                  <tr key={request.id}>
                    <td data-label="Date" className="cell-date">
                      {formatDate(request.created_at)}
                    </td>
                    <td data-label="Requester" className="cell-requester">
                      {request.requester_name}
                    </td>
                    <td data-label="Location">{request.location}</td>
                    <td data-label="Description" className="cell-description">
                      <Description text={request.description} />
                    </td>
                    <td data-label="Priority">
                      <span className={"badge badge-" + slug(request.priority)}>
                        {request.priority}
                      </span>
                    </td>
                    <td data-label="Status">
                      <select
                        className={
                          "status-select status-" + slug(request.status)
                        }
                        aria-label={"Status for " + request.requester_name}
                        value={request.status}
                        onChange={(event) =>
                          handleStatusChange(request.id, event.target.value)
                        }
                      >
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>

      <div className="toasts" role="status">
        {toasts.map((toast) => (
          <div key={toast.id} className={"toast toast-" + toast.kind}>
            <Icon name={toast.kind === "success" ? "check" : "alert"} />
            <span>{toast.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              <Icon name="close" />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
