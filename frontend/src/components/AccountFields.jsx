import FormField from "./FormField";
import PasswordInput from "./PasswordInput";
import { fieldState } from "../formErrors";

export default function AccountFields({ register, errors }) {
  return (
    <>
      <FormField id="username" label="Username" error={errors.username?.message}>
        <input {...fieldState("username", errors.username)} autoComplete="username" spellCheck={false}
          {...register("username", { required: "Enter a username." })} className="field" />
      </FormField>
      <FormField id="email" label="Email" error={errors.email?.message}>
        <input {...fieldState("email", errors.email)} type="email" autoComplete="email" spellCheck={false}
          {...register("email", { required: "Enter an email address.", pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address." } })} className="field" />
      </FormField>
      <FormField id="password" label="Password" error={errors.password?.message}>
        <PasswordInput {...fieldState("password", errors.password)} autoComplete="new-password"
          {...register("password", { required: "Enter a password.", minLength: { value: 8, message: "Use at least 8 characters." } })} />
      </FormField>
    </>
  );
}
