import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import authService from "../../services/auth";
import { logout } from "../../Store/authSlice";
import Button from "../Button";

const LogoutBtn = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const logoutHandler = async () => {
    setLoading(true);
    setError("");
    try {
      await authService.logout();
      dispatch(logout());
      navigate("/login", { replace: true });
    } catch (logoutError) {
      setError(logoutError.message || "You could not be signed out. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Button onClick={logoutHandler} disabled={loading}>
        <LogOut size={18} />
        {loading ? "Signing out..." : "Logout"}
      </Button>
      {error && <p className="mt-2 text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
};

export default LogoutBtn;
