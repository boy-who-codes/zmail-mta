/**
 * Roundcube Webmail Universal URL Resolver
 * Resolves the appropriate Roundcube endpoint based on whether the user is accessing
 * via Next.js direct port (3000), standard Nginx Gateway (80/443), or custom domain.
 */
export const getRoundcubeUrl = (): string => {
  if (typeof window === "undefined") return "/roundcube/";
  
  const { hostname, port } = window.location;

  // If user is directly on Next.js container (Port 3000):
  // Port 8085 is mapped directly to the Roundcube Apache container.
  if (port === "3000") {
    return `http://${hostname}:8085/`;
  }

  // If browsing through standard Nginx gateway (port 80 or 443) or custom domain:
  return "/roundcube/";
};
