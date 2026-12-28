export const Face = ({ name }: { name: string }) => <span className="face" aria-hidden>{[...name.trim()][0]?.toUpperCase()}</span>
