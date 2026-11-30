import { router } from 'expo-router';
import { Button, Host, Menu } from '@expo/ui/swift-ui';
import { buttonStyle, labelStyle } from '@expo/ui/swift-ui/modifiers';

export function MoreMenu() {
  return (
    <Host matchContents colorScheme="light">
      <Menu
        label="More"
        systemImage="gearshape"
        modifiers={[buttonStyle('glass'), labelStyle('iconOnly')]}
      >
        <Button
          label="Replay onboarding"
          systemImage="arrow.counterclockwise"
          onPress={() => router.replace('/onboarding/welcome')}
        />
      </Menu>
    </Host>
  );
}
