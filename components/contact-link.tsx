import { linkClass } from "./ui/styles";

export function ContactLink({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      className={`${linkClass} break-words`}
    >
      {email}
    </a>
  );
}
