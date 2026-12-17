import { AuthError, isAuthSessionMissingError } from "@supabase/supabase-js";

export const getPasswordErrorMessage = (error: AuthError): string => {
  if (isAuthSessionMissingError(error)) {
    return "Sesja wygasła. Zaloguj się ponownie lub poproś o nowy link";
  }

  switch (error.code) {
    case "current_password_invalid":
      return "Obecne hasło jest nieprawidłowe";
    case "current_password_required":
      return "Zmień hasło w ustawieniach konta, podając obecne hasło, lub użyj linku do resetowania hasła";
    case "same_password":
      return "Nowe hasło musi różnić się od obecnego";
    case "weak_password":
      return "Nowe hasło jest zbyt słabe. Użyj dłuższego lub trudniejszego hasła";
    case "over_request_rate_limit":
      return "Zbyt wiele prób. Spróbuj ponownie za kilka minut";
    case "session_expired":
    case "refresh_token_not_found":
    case "refresh_token_already_used":
    case "bad_jwt":
      return "Sesja wygasła. Zaloguj się ponownie lub poproś o nowy link";
    case "reauthentication_needed":
      return "Ze względów bezpieczeństwa zaloguj się ponownie i spróbuj jeszcze raz";
    default:
      return "Nie udało się zmienić hasła. Spróbuj ponownie później";
  }
};
