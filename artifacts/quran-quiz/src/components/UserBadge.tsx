import { LogIn, LogOut, Flame, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQFUser, useQFLogout, useQFStreak } from "@/hooks/useQFUser";

export default function UserBadge() {
  const { data: me, isLoading } = useQFUser();
  const logout = useQFLogout();
  const { data: streak } = useQFStreak();

  if (isLoading) return null;

  // API not configured — hide entirely
  if (!me?.hasCredentials) return null;

  if (!me?.user) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="gap-2 text-xs border-primary/30 hover:border-primary/60"
        onClick={() => { window.location.href = "/api/auth/login"; }}
      >
        <LogIn className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Login with Quran.com</span>
        <span className="sm:hidden">Login</span>
      </Button>
    );
  }

  const user = me.user;
  const displayName = user.name ?? user.email ?? "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 px-2">
          {user.picture ? (
            <img src={user.picture} alt={displayName} className="h-7 w-7 rounded-full object-cover" />
          ) : (
            <div className="h-7 w-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
              {initials}
            </div>
          )}
          {typeof streak === "number" && streak > 0 && (
            <span className="hidden sm:flex items-center gap-1 text-xs text-orange-500 font-semibold">
              <Flame className="h-3.5 w-3.5" />
              {streak}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <div className="px-3 py-2 flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{displayName}</p>
            {user.email && (
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            )}
          </div>
        </div>
        {typeof streak === "number" && streak > 0 && (
          <>
            <DropdownMenuSeparator />
            <div className="px-3 py-2 flex items-center gap-2 text-sm text-orange-500">
              <Flame className="h-4 w-4" />
              <span className="font-semibold">{streak} day streak</span>
            </div>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive gap-2 cursor-pointer"
          onClick={() => logout.mutate()}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
