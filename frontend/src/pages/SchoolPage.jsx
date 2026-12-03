import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import PageHeader from "../components/PageHeader.jsx";
import FormField from "../components/FormField.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage.jsx";

export default function SchoolPage() {
  const [school, setSchool] = useState(null);
  const [campuses, setCampuses] = useState([]);
  const [campusName, setCampusName] = useState("");
  const [campusAddress, setCampusAddress] = useState("");
  const [selectedCampus, setSelectedCampus] = useState(null);
  const [showCampusForm, setShowCampusForm] = useState(false);
  const [schoolLoading, setSchoolLoading] = useState(true);
  const [campusesLoading, setCampusesLoading] = useState(true);
  const [schoolError, setSchoolError] = useState("");
  const [campusesError, setCampusesError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [savingSchool, setSavingSchool] = useState(false);
  const [addingCampus, setAddingCampus] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setSchoolLoading(true);
    setCampusesLoading(true);
    setSchoolError("");
    setCampusesError("");

    api("/api/school")
      .then((schoolData) => {
        if (active) {
          if (!schoolData) throw new Error("No school information was returned.");
          setSchool(schoolData);
        }
      })
      .catch((err) => {
        if (active) setSchoolError(err.message);
      })
      .finally(() => {
        if (active) setSchoolLoading(false);
      });

    api("/api/campuses")
      .then((campusData) => {
        if (active) setCampuses(Array.isArray(campusData) ? campusData : []);
      })
      .catch((err) => {
        if (active) setCampusesError(err.message);
      })
      .finally(() => {
        if (active) setCampusesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  async function saveSchool(event) {
    event.preventDefault();
    setSavingSchool(true);
    setMessage("");
    setActionError("");
    try {
      const saved = await api("/api/school", "PUT", school);
      setSchool(saved);
      setSchoolError("");
      setMessage("School information saved.");
    } catch (err) {
      setActionError(`We couldn't save the school information. ${err.message}`);
    } finally {
      setSavingSchool(false);
    }
  }

  async function addCampus(event) {
    event.preventDefault();
    const name = campusName.trim();
    if (!name) {
      setActionError("Please enter a campus name.");
      return;
    }

    setAddingCampus(true);
    setMessage("");
    setActionError("");
    try {
      const saved = await api("/api/campuses", "POST", {
        name,
        address: campusAddress.trim(),
        schoolId: school.id
      });
      setCampuses((current) => [...current, saved]);
      setSelectedCampus(saved);
      setCampusName("");
      setCampusAddress("");
      setShowCampusForm(false);
      setCampusesError("");
      setMessage("Campus added.");

      try {
        const updatedCampuses = await api("/api/campuses");
        if (Array.isArray(updatedCampuses)) {
          setCampuses(updatedCampuses);
          setCampusesError("");
        }
      } catch (err) {
        setCampusesError(`Campus was added, but the campus list couldn't refresh. ${err.message}`);
      }
    } catch (err) {
      setActionError(`We couldn't add the campus. ${err.message}`);
    } finally {
      setAddingCampus(false);
    }
  }

  if (schoolLoading && !school) {
    return (
      <div>
        <PageHeader title="School Profile" description="Keep your school details and campus locations up to date." />
        <LoadingState>Loading school information...</LoadingState>
      </div>
    );
  }

  if (schoolError && !school) {
    return (
      <div>
        <PageHeader title="School Profile" description="Keep your school details and campus locations up to date." />
        <ErrorState
          title="School information could not be loaded"
          message={schoolError}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      </div>
    );
  }

  return (
    <div className="school-profile-page">
      <PageHeader title="School Profile" description="Keep your school details and campus locations up to date." />

      {message && <p className="ok school-profile-notice" role="status" aria-live="polite">{message}</p>}
      {actionError && <ErrorState title="Please try again" message={actionError} />}

      {schoolError && (
        <ErrorState
          title="School information could not be refreshed"
          message={schoolError}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      )}

      <section className="card school-info-section" aria-labelledby="school-information-heading">
        <div className="school-section-heading">
          <h2 id="school-information-heading">School Information</h2>
          <p>These are the basic details about your school.</p>
        </div>
        <form className="school-info-form" onSubmit={saveSchool}>
          <FormField label="School Name">
            <input
              autoComplete="organization"
              placeholder="For example, Green Valley School"
              value={school?.name || ""}
              onChange={(event) => setSchool({ ...school, name: event.target.value })}
            />
          </FormField>
          <FormField label="School Code" hint="A short code used to identify your school.">
            <input
              placeholder="For example, GVS01"
              value={school?.code || ""}
              onChange={(event) => setSchool({ ...school, code: event.target.value })}
            />
          </FormField>
          <FormField label="Address">
            <input
              autoComplete="street-address"
              placeholder="Street, town or city"
              value={school?.address || ""}
              onChange={(event) => setSchool({ ...school, address: event.target.value })}
            />
          </FormField>
          <FormField label="Phone Number">
            <input
              type="tel"
              autoComplete="tel"
              placeholder="School phone number"
              value={school?.phone || ""}
              onChange={(event) => setSchool({ ...school, phone: event.target.value })}
            />
          </FormField>
          <FormField label="Email Address">
            <input
              type="email"
              autoComplete="email"
              placeholder="school@example.com"
              value={school?.email || ""}
              onChange={(event) => setSchool({ ...school, email: event.target.value })}
            />
          </FormField>
          <FormField label="Website">
            <input
              type="url"
              placeholder="https://school.example"
              value={school?.website || ""}
              onChange={(event) => setSchool({ ...school, website: event.target.value })}
            />
          </FormField>
          <div className="school-form-actions">
            <button type="submit" disabled={savingSchool}>
              {savingSchool ? "Saving..." : "Save school information"}
            </button>
          </div>
        </form>
      </section>

      <section className="school-campuses-section" aria-labelledby="school-campuses-heading">
        <div className="school-section-top">
          <div className="school-section-heading">
            <h2 id="school-campuses-heading">School Campuses</h2>
            <p>A campus is another location or branch of your school.</p>
          </div>
          {!showCampusForm && (
            <button type="button" onClick={() => setShowCampusForm(true)}>Add Campus</button>
          )}
        </div>

        {showCampusForm && (
          <form className="card campus-form" onSubmit={addCampus}>
            <div className="school-section-heading">
              <h3>Add a campus</h3>
              <p>Enter the name and address of this school location.</p>
            </div>
            <div className="campus-form-fields">
              <FormField label="Campus Name" required>
                <input
                  autoFocus
                  required
                  placeholder="For example, North Campus"
                  value={campusName}
                  onChange={(event) => setCampusName(event.target.value)}
                />
              </FormField>
              <FormField label="Campus Address (Optional)">
                <input
                  placeholder="Street, town or city"
                  value={campusAddress}
                  onChange={(event) => setCampusAddress(event.target.value)}
                />
              </FormField>
            </div>
            <div className="campus-form-actions">
              <button type="submit" disabled={addingCampus}>
                {addingCampus ? "Adding..." : "Save Campus"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setShowCampusForm(false);
                  setCampusName("");
                  setCampusAddress("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {campusesError && (
          <ErrorState
            title="Campus list could not be updated"
            message={campusesError}
            onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
          />
        )}
        {campusesLoading ? (
          <LoadingState>Loading school campuses...</LoadingState>
        ) : campuses.length === 0 ? (
          <EmptyState
            className="school-campus-empty"
            title="No campuses added yet"
            message="Add a campus when your school has another location or branch."
            action={showCampusForm ? null : <button type="button" onClick={() => setShowCampusForm(true)}>Add your first campus</button>}
          />
        ) : (
          <div className="campus-card-grid">
            {campuses.map((campus) => (
              <article className="card campus-card" key={campus.id}>
                <div>
                  <h3>{campus.name}</h3>
                  <p>{campus.address || "No address added"}</p>
                </div>
                <button
                  type="button"
                  className="secondary"
                  aria-expanded={selectedCampus?.id === campus.id}
                  onClick={() => setSelectedCampus(selectedCampus?.id === campus.id ? null : campus)}
                >
                  {selectedCampus?.id === campus.id ? "Hide details" : "View details"}
                </button>
              </article>
            ))}
          </div>
        )}

        {selectedCampus && (
          <section className="card campus-details" aria-labelledby="campus-details-heading">
            <div className="campus-details-heading">
              <div>
                <h3 id="campus-details-heading">{selectedCampus.name}</h3>
                <p>School and campus details</p>
              </div>
              <button type="button" className="secondary" onClick={() => setSelectedCampus(null)}>Close details</button>
            </div>
            <dl className="campus-details-list">
              <div><dt>School Name</dt><dd>{school?.name || "Not added"}</dd></div>
              <div><dt>School Code</dt><dd>{school?.code || "Not added"}</dd></div>
              <div><dt>School Address</dt><dd>{school?.address || "Not added"}</dd></div>
              <div><dt>Phone Number</dt><dd>{school?.phone || "Not added"}</dd></div>
              <div><dt>Email Address</dt><dd>{school?.email || "Not added"}</dd></div>
              <div><dt>Website</dt><dd>{school?.website || "Not added"}</dd></div>
              <div><dt>Campus Address</dt><dd>{selectedCampus.address || "Not added"}</dd></div>
            </dl>
          </section>
        )}
      </section>
    </div>
  );
}
