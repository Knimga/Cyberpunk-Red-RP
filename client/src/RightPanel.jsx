import DiceRoller from "./DiceRoller";
import AvatarUpload from "./AvatarUpload";

// The right vertical bar — mirrors Sidebar.jsx on the left. Owns the panel's
// own layout (width/border/scroll); each thing inside (DiceRoller today,
// more later) is just a section stacked in this column, not a panel itself.
export default function RightPanel({
  conversationId,
  myCharacterName,
  myCharacterDetails,
  myAvatarUrl,
  onAvatarUploaded,
}) {
  return (
    <nav id="right-panel">
      {myCharacterName && (
        <>
          <strong id="character-name-header">{myCharacterName}</strong>
          {myCharacterDetails && (
            <p id="character-role-level">
              Level {myCharacterDetails.level} {myCharacterDetails.role}
            </p>
          )}
          <hr />
          <AvatarUpload conversationId={conversationId} avatarUrl={myAvatarUrl} onUploaded={onAvatarUploaded} />
          <hr />
        </>
      )}
      <DiceRoller conversationId={conversationId} />
    </nav>
  );
}
