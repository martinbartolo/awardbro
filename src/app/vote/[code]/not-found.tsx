import { NotFoundPage } from "~/app/components/not-found-page";

/** A vote link or QR code for a show that isn't there: from last year's show, or mistyped */
export default function NotFound() {
  return (
    <NotFoundPage title="This show isn't here">
      The code may be mistyped, or the show may have been deleted. Enter the
      room code from the big screen.
    </NotFoundPage>
  );
}
