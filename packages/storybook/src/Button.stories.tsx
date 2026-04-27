import { Button } from "@fifth-door/loom-client";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "loom-client/Button",
  component: Button,
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "primary", "destructive", "outline", "secondary", "ghost", "link"],
    },
    size: {
      control: "select",
      options: ["default", "sm", "lg", "icon"],
    },
    disabled: { control: "boolean" },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { children: "Submit" },
};

export const Destructive: Story = {
  args: { children: "Delete", variant: "destructive" },
};

export const Outline: Story = {
  args: { children: "Cancel", variant: "outline" },
};

export const Secondary: Story = {
  args: { children: "Skip", variant: "secondary" },
};

export const Ghost: Story = {
  args: { children: "More info", variant: "ghost" },
};

export const Link: Story = {
  args: { children: "Learn more", variant: "link" },
};

export const Small: Story = {
  args: { children: "Small", size: "sm" },
};

export const Large: Story = {
  args: { children: "Large", size: "lg" },
};
