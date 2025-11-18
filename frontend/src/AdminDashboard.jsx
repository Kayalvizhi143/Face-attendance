import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

function AdminDashboard() {
  const [records, setRecords] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [search, setSearch] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // FETCH ATTENDANCE FROM BACKEND
  const fetchRecords = async () => {
    try {
      const res = await fetch("http://localhost:4000/attendance");
      const data = await res.json();
      setRecords(data);
      setLoading(false);
    } catch (err) {
      console.error("Failed to load attendance:", err);
    }
  };

  useEffect(() => {
    fetchRecords();
    const interval = setInterval(fetchRecords, 8000);
    return () => clearInterval(interval);
  }, []);

  // GROUP INTO IN–OUT FORMAT
  useEffect(() => {
    const grouped = {};

    records.forEach((r) => {
      const date = new Date(r.detected_at).toISOString().split("T")[0];

      const key = `${r.name}-${date}`;

      if (!grouped[key]) {
        grouped[key] = {
          name: r.name,
          date,
          time_in: "",
          time_out: "",
        };
      }

      if (r.type === "IN") {
        grouped[key].time_in = new Date(r.detected_at).toLocaleTimeString();
      } else if (r.type === "OUT") {
        grouped[key].time_out = new Date(r.detected_at).toLocaleTimeString();
      }
    });

    let finalData = Object.values(grouped);

    if (search.trim() !== "") {
      finalData = finalData.filter((r) =>
        r.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (filterDate) {
      finalData = finalData.filter((r) => r.date === filterDate);
    }

    setAttendance(finalData);
  }, [records, search, filterDate]);

  // LOGOUT
  const handleLogout = () => {
    alert("Logged out");
    navigate("/");
  };

  // DOWNLOAD EXCEL
  const handleDownloadExcel = () => {
    const formatted = attendance.map((r) => ({
      Name: r.name,
      Date: r.date,
      "Time In": r.time_in,
      "Time Out": r.time_out,
    }));

    const worksheet = XLSX.utils.json_to_sheet(formatted);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");

    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });

    saveAs(
      new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "attendance_records.xlsx"
    );
  };

  return (
    <div style={{ padding: "2rem", backgroundColor: "#f3f4f6", minHeight: "100vh" }}>
      <h2 style={{ textAlign: "center" }}>Admin Dashboard</h2>

      {/* Search & Date Filter */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: "10px",
          marginBottom: "1rem",
        }}
      >
        <input
          type="text"
          placeholder="Search name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            padding: "0.5rem",
            border: "1px solid #ccc",
            borderRadius: "6px",
            width: "200px",
          }}
        />

        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          style={{
            padding: "0.5rem",
            border: "1px solid #ccc",
            borderRadius: "6px",
          }}
        />

        <button
          onClick={() => {
            setSearch("");
            setFilterDate("");
          }}
          style={{
            padding: "0.5rem 1rem",
            borderRadius: "6px",
            border: "none",
            background: "#6b7280",
            color: "white",
          }}
        >
          Clear
        </button>

        <button
          onClick={handleDownloadExcel}
          style={{
            padding: "0.5rem 1rem",
            borderRadius: "6px",
            border: "none",
            background: "#2563eb",
            color: "white",
          }}
        >
          Download
        </button>

        <button
          onClick={() => navigate("/add-member")}
          style={{
            padding: "0.5rem 1rem",
            borderRadius: "6px",
            border: "none",
            background: "#10b981",
            color: "white",
          }}
        >
          Add Member
        </button>

        <button
          onClick={handleLogout}
          style={{
            padding: "0.5rem 1rem",
            borderRadius: "6px",
            border: "none",
            background: "#dc2626",
            color: "white",
          }}
        >
          Logout
        </button>
      </div>

      {/* TABLE */}
      <table
        style={{
          width: "90%",
          margin: "auto",
          borderCollapse: "collapse",
          background: "white",
        }}
      >
        <thead>
          <tr style={{ background: "#2563eb", color: "white" }}>
            <th style={{ padding: "10px" }}>Name</th>
            <th style={{ padding: "10px" }}>Date</th>
            <th style={{ padding: "10px" }}>Time In</th>
            <th style={{ padding: "10px" }}>Time Out</th>
          </tr>
        </thead>

        <tbody>
          {loading ? (
            <tr>
              <td colSpan="4" style={{ padding: "1rem", textAlign: "center" }}>
                Loading...
              </td>
            </tr>
          ) : attendance.length === 0 ? (
            <tr>
              <td colSpan="4" style={{ padding: "1rem", textAlign: "center" }}>
                No records found
              </td>
            </tr>
          ) : (
            attendance.map((r, index) => (
              <tr key={index}>
                <td style={{ textAlign: "center", padding: "10px" }}>{r.name}</td>
                <td style={{ textAlign: "center", padding: "10px" }}>{r.date}</td>
                <td style={{ textAlign: "center", padding: "10px" }}>{r.time_in}</td>
                <td style={{ textAlign: "center", padding: "10px" }}>
                  {r.time_out || "--"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default AdminDashboard;