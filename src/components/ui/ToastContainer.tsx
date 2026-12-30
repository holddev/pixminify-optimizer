import { toasts } from "../../lib/toastStore";
import { SingleToast } from "./toast/SingleToast";

const MAX_VISIBLE_TOASTS = 3;

export function ToastContainer() {
  const activeToasts = toasts.value.slice(0, MAX_VISIBLE_TOASTS);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      class="fixed bottom-3.5 sm:bottom-5 inset-x-0 sm:inset-x-auto sm:right-5 mx-auto sm:mx-0 z-50 flex flex-col gap-2 max-w-[calc(100vw-1.5rem)] sm:max-w-md w-full px-1.5 sm:px-0 pointer-events-none items-center sm:items-end"
    >
      {activeToasts.map((item) => (
        <div key={item.id} class="pointer-events-auto w-full">
          <SingleToast item={item} />
        </div>
      ))}
    </div>
  );
}

export default ToastContainer;