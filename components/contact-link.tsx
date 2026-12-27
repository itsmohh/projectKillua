export function ContactLink({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      className="break-words text-blue-700 underline underline-offset-4 dark:text-blue-400"
    >
      {email}
    </a>
  );
}
