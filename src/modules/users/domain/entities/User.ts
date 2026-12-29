import { Role } from "@users/domain/enums/Role";

interface UserProps {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  isActive: boolean;
  role: Role;
  deactivatedAt?: Date | null;
}

export class User {
  private constructor(private props: UserProps) {}

  static fromPersistence(props: UserProps): User {
    return new User({ ...props });
  }

  get id(): string { return this.props.id; }
  get email(): string { return this.props.email; }
  get name(): string { return this.props.name; }
  get role(): Role { return this.props.role; }
  get isActive(): boolean { return this.props.isActive; }
  get deactivatedAt(): Date | null { return this.props.deactivatedAt ?? null; }
  get isDeactivated(): boolean { return this.deactivatedAt !== null; }
  get passwordHash(): string { return this.props.passwordHash; }

  activate(): void { this.props.isActive = true; }
  changeRole(role: Role): void { this.props.role = role; }
  isCoordinator(): boolean { return this.props.role === Role.COORDINATOR; }
  canParticipate(): boolean { return this.props.isActive; }
}
