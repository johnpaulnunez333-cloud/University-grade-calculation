import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import ErrorBox from "../ErrorBox";

export default function UsersPanel() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api("/api/v1/admin/users");
      setUsers(data.users);
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleUnlock(userId) {
    setError(null);
    setNotice("");
    try {
      await api(`/api/v1/admin/users/${userId}/unlock`, { method: "POST" });
      setNotice("Account unlocked.");
      await load();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <ErrorBox error={error} />
      {notice && <div className="alert alert-success py-2 small">{notice}</div>}
      <div className="glass">
        <div className="table-wrap">
          <table className="table table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Failed logins</th>
                <th>Locked until</th>
                <th>Joined</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const locked = user.locked_until && new Date(user.locked_until) > new Date();
                return (
                  <tr key={user.id}>
                    <td className="small">{user.full_name}</td>
                    <td className="small">{user.email}</td>
                    <td>
                      <span className={`badge ${user.role === "admin" ? "bg-primary" : "bg-secondary"}`}>{user.role}</span>
                    </td>
                    <td className="small">{user.failed_logins}</td>
                    <td className="small text-nowrap">
                      {locked ? new Date(user.locked_until).toLocaleString() : "--"}
                    </td>
                    <td className="small text-nowrap">{new Date(user.created_at).toLocaleDateString()}</td>
                    <td className="text-end">
                      {locked && (
                        <button type="button" className="btn btn-sm btn-outline-success" onClick={() => handleUnlock(user.id)}>
                          Unlock
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {users.length === 0 && <p className="small text-muted mb-0">No users yet.</p>}
      </div>
    </>
  );
}
