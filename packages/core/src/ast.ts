export interface GraphiteDiagram {
  type: 'flowchart' | 'sequence' | 'erd' | 'class' | 'state' | 'c4' | 'gantt' | 'mindmap' | 'net';
  elements: DiagramElement[];
}

export type DiagramElement = 
  | NodeDefinition 
  | EdgeDefinition 
  | StyleBlock 
  | SequenceAction 
  | NoteDefinition
  | ERDEntity
  | ERDRelationship
  | ClassDefinition
  | ClassRelationship
  | VariableDefinition
  | MixinDefinition
  | ImportDefinition
  | C4Element
  | C4Boundary
  | GanttTask
  | GanttMilestone
  | MindMapNode;

export interface GanttTask {
  type: 'gantt-task';
  id: string;
  label: string;
  start?: string; // Date string or offset
  duration?: string; // e.g. "5d"
  dependencies?: string[];
  properties?: Record<string, string>;
}

export interface GanttMilestone {
  type: 'gantt-milestone';
  id: string;
  label: string;
  at: string;
  properties?: Record<string, string>;
}

export interface MindMapNode {
  type: 'mindmap-node';
  id: string;
  label: string;
  children?: MindMapNode[];
}

export interface C4Element {
  type: 'c4-element';
  c4Type: 'person' | 'system' | 'container' | 'component';
  id: string;
  label: string;
  description?: string;
  technology?: string;
  properties?: Record<string, string>;
}

export interface C4Boundary {
  type: 'c4-boundary';
  id: string;
  label: string;
  children: DiagramElement[];
}

export interface ImportDefinition {
  type: 'import';
  path: string;
}

export interface VariableDefinition {
  type: 'variable';
  name: string;
  value: string;
}

export interface MixinDefinition {
  type: 'mixin';
  name: string;
  styles: Record<string, string>;
}

export interface NodeDefinition {
  type: 'node';
  id: string;
  label?: string;
  shape?: string;
  properties?: Record<string, string>;
  children?: DiagramElement[];
}

export interface EdgeDefinition {
  type: 'edge';
  from: string;
  to: string;
  label?: string;
  arrowType?: '->' | '<--' | '-->' | '<->' | 'o--' | '--o' | '||--o{';
  properties?: Record<string, string>;
}

export interface StyleBlock {
  type: 'style';
  target: string;
  styles: Record<string, string>;
}

export interface SequenceAction {
  type: 'action';
  action: 'activate' | 'deactivate';
  target: string;
}

export interface NoteDefinition {
  type: 'note';
  target: string;
  text: string;
  properties?: Record<string, string>;
}

export interface ERDEntity {
  type: 'entity';
  id: string;
  attributes: ERDAttribute[];
}

export interface ERDAttribute {
  name: string;
  dataType?: string;
  isPrimaryKey?: boolean;
}

export interface ERDRelationship {
  type: 'relationship';
  from: string;
  to: string;
  cardinality: string;
  label?: string;
}

export interface ClassDefinition {
  type: 'class-def';
  id: string;
  /** `interface Foo {}` or `abstract class Foo {}` */
  stereotype?: 'interface' | 'abstract';
  fields: ClassMember[];
  methods: ClassMember[];
}

export interface ClassMember {
  visibility?: '+' | '-' | '#' | '~';
  name: string;
  type?: string;
  parameters?: string; // For methods
}

export interface ClassRelationship {
  type: 'class-rel';
  from: string;
  to: string;
  relType: '--|>' | '*--' | 'o--' | '-->' | '..|>' | '..>';
  /** Optional crow's-foot cardinality (e.g. `||--o{`) when used in class diagrams */
  cardinality?: string;
  label?: string;
}
