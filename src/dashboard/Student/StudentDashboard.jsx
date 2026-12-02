import React from "react";
import { Link } from "react-router-dom";

const StudentDashboard = () => {
  return (
    <div>
      <h1>Student Dashboard</h1>
      <ul>
        <li>
          <Link to="/admission">Online Admission</Link>
        </li>
        <li>
          <Link to="/courses">Course Registration</Link>
        </li>
        <li>
          <Link to="/routine">Class Routine</Link>
        </li>
        <li>
          <Link to="/results">Exam Results</Link>
        </li>
        <li>
          <Link to="/fees">Fees Payment</Link>
        </li>
      </ul>
    </div>
  );
};

export default StudentDashboard;
