import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import AuthShell from "../components/AuthShell";
import AccountFields from "../components/AccountFields";
import { setFormError } from "../formErrors";

export default function Register() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm();

  async function submit(data) {
    try {
      await registerUser(data);
      toast.success("Account created.");
      navigate("/tickets", { replace: true });
    } catch (error) {
      setFormError(error, ["username", "email", "password"], setError, "Could not create your account. Try again.");
    }
  }

  return (
    <AuthShell title="Create an Account" subtitle="Register to open and track support tickets."
      footer={<p className="text-sm">Already have an account? <Link to="/login" className="link">Log In</Link></p>}>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <AccountFields register={register} errors={errors} />
        {errors.root && <p role="alert" className="field-error">{errors.root.message}</p>}
        <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting ? "Creating Account…" : "Create Account"}
        </button>
      </form>
    </AuthShell>
  );
}
