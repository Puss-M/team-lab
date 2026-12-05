"use client";

/**
 * Dismiss / answer buttons for one application.
 *
 * The confirm prompt has to run in a Client Component: a Server Component
 * cannot pass `onSubmit` to a `<form>`.
 */
export default function ApplicationActions({
  id,
  name,
  issueAction,
  dismissAction,
}: {
  id: string;
  name: string;
  issueAction: (formData: FormData) => void | Promise<void>;
  dismissAction: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <form action={issueAction}>
        <input type="hidden" name="applicationId" value={id} />
        <input type="hidden" name="note" value={name} />
        <input type="hidden" name="seats" value="1" />
        <input type="hidden" name="days" value="14" />
        <button type="submit" className="wb-btn wb-btn-solid wb-btn-sm">
          发一个邀请码
        </button>
      </form>

      <form
        action={dismissAction}
        onSubmit={(event) => {
          if (!window.confirm(`忽略「${name}」的申请？`)) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
          忽略
        </button>
      </form>
    </div>
  );
}
