import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthShell from "../components/AuthShell";
import FormField from "../components/FormField";
import PasswordInput from "../components/PasswordInput";
import { fieldState, setFormError } from "../formErrors";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm();

  async function submit({ username, password }) {
    try {
      await login(username, password);
      navigate("/tickets", { replace: true });
    } catch (error) {
      setFormError(error, ["username", "password"], setError, "Could not log in. Check your credentials or try again.");
    }
  }

  return (
    <AuthShell title="Log In" subtitle="Open your support workspace."
      footer={<p className="text-sm">Need an account? <Link to="/register" className="link">Register</Link></p>}>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <FormField id="username" label="Username" error={errors.username?.message}>
          <input {...fieldState("username", errors.username)} autoComplete="username" spellCheck={false}
            {...register("username", { required: "Enter your username." })} className="field" />
        </FormField>
        <FormField id="password" label="Password" error={errors.password?.message}>
          <PasswordInput {...fieldState("password", errors.password)} autoComplete="current-password"
            {...register("password", { required: "Enter your password." })} />
        </FormField>
        {errors.root && <p role="alert" className="field-error">{errors.root.message}</p>}
        <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting ? "Logging In…" : "Log In"}
        </button>
      </form>
    </AuthShell>
  );
}
