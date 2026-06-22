import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity('component_parameters_schema')
export class ComponentParametersSchemaEntity {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: 'json' })
    schema!: object;

    @Column({ type: 'json', nullable: true })
    activeParameters!: object | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
