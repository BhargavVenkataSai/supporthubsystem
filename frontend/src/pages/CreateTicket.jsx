import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import client from "../api/client";
import FormField from "../components/FormField";
import { fieldState, setFormError } from "../formErrors";
import { priorities, label } from "../ticketOptions";

export default function CreateTicket() {
  const navigate = useNavigate();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting, isDirty } } =
    useForm({ defaultValues: { priority: "MEDIUM" } });

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  async function submit({ attachment, ...fields }) {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.append(key, value.trim());
    if (attachment.length) data.append("attachment", attachment[0]);
    try {
      const response = await client.post("/tickets/", data);
      toast.success("Ticket created.");
      navigate("/tickets/" + response.data.id);
    } catch (error) {
      setFormError(error, ["subject", "description", "priority", "attachment"], setError, "Could not create the ticket. Try again.");
    }
  }

  return (
    <div className="page max-w-3xl">
      <Link to="/tickets" className="link text-sm">Back to Tickets</Link>
      <h1 className="page-title mb-5 mt-3">New Ticket</h1>
      <form onSubmit={handleSubmit(submit)} className="card space-y-5 p-4 sm:p-7" noValidate>
        <FormField id="subject" label="Subject" error={errors.subject?.message}>
          <input {...fieldState("subject", errors.subject)} autoComplete="off" maxLength={200}
            {...register("subject", { validate: (value) => Boolean(value.trim()) || "Enter a subject." })} className="field" />
        </FormField>
        <FormField id="description" label="Description" error={errors.description?.message}>
          <textarea {...fieldState("description", errors.description)} autoComplete="off" rows={6}
            {...register("description", { validate: (value) => Boolean(value.trim()) || "Describe the issue." })} className="field" />
        </FormField>
        <FormField id="priority" label="Priority" error={errors.priority?.message}>
          <select {...fieldState("priority", errors.priority)} {...register("priority")} className="field sm:max-w-xs">
            {priorities.map((priority) => <option key={priority} value={priority}>{label(priority)}</option>)}
          </select>
        </FormField>
        <FormField id="attachment" label="Attachment (optional)" error={errors.attachment?.message}>
          <input {...fieldState("attachment", errors.attachment)} type="file"
            {...register("attachment", { validate: (files) => !files.length || files[0].size <= 10485760 || "Choose a file no larger than 10 MB." })}
            className="field" />
          <p className="mt-1 text-xs text-muted-foreground">Maximum file size 10 MB.</p>
        </FormField>
        {errors.root && <p role="alert" className="field-error">{errors.root.message}</p>}
        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>{isSubmitting ? "Creating Ticket…" : "Create Ticket"}</button>
      </form>
    </div>
  );
}
