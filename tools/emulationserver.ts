import * as opcua from 'node-opcua';
import { StatusCodes, NodeClass, Variant,DataType,  } from 'node-opcua';
import  * as fs from 'fs';
import { add } from 'winston';
const server = new opcua.OPCUAServer({
    port: 3005, // choose a port number
    resourcePath: '/UA/MyLittleServer',
    hostname: '0.0.0.0'
});

function addObject(parentNode:  opcua.UAVariable | opcua.UAObject, namespace: opcua.Namespace, node: any) 
{
    try {
        console.log(node.nodeId);
        console.log(`dataType: ${node.dataType}`);

        let variable = new opcua.Variant({
            dataType: node.dataType,
            value: node.dataType == opcua.DataType.Boolean ? false: node.dataType == opcua.DataType.String ? "": 0,
        });

        
        let opcuaNode =namespace.addVariable({
            componentOf: parentNode,
            nodeId: node.nodeId,            
            browseName: node.displayName,
            dataType: node.dataType,
            minimumSamplingInterval: 10,
            value: {
                get: () => {
                    return variable;
                },
                set: (variant: opcua.Variant) => {
                        variable = variant;

                        const date = new Date();
                        const dateString = date.toISOString();

                        console.log(`${dateString}: set value ${node.displayName} to ${variant.value}`);
                        return opcua.StatusCodes.Good;
                },
            },
        });
        for (const childNode of node.children) {
                
                addObject(opcuaNode, namespace, childNode);


            
        }
    } catch (error) {
        console.log(error);
    }
}

server.initialize(() => {
    let addressSpace = server.engine.addressSpace;

        if (addressSpace) {
            
 
 
        let namespace = addressSpace.getOwnNamespace();
        let componentId = '';
        let device : opcua.UAObject;

        device = namespace.addObject({
            organizedBy: namespace.addressSpace.rootFolder.objects,
            browseName: "MyDevice",
            nodeId: "ns=1;i=1000",
                });

        // for (let i = 2; i < 6; i++) {
        
        // device = namespace.addObject({
        //     organizedBy: namespace.addressSpace.rootFolder.objects,
        //     browseName: "MyDevice1",
        //     nodeId: "ns="+i.toString() +";i=1000",
        //         });
        //     }
        const nodes = JSON.parse(fs.readFileSync('output.json', 'utf-8'));

        // namespace.addVariable({
        //     nodeId: 'ns=1;s=myvar',
        //     browseName: 'currentComponent:id',
        //     componentOf: device,
        //     dataType: opcua.DataType.String,
        //     value: {
        //         get: () => {
        //             return new opcua.Variant({
        //                 dataType: opcua.DataType.String,
        //                 value: componentId,
        //             });
        //         },
        //         set: (variant: { value: string }) => {
        //             componentId = variant.value;
        //             console.log(`set componentId ${componentId}`);
        //             return StatusCodes.Good;
        //         },
        //     },
        // });

        for (const node of nodes) {
            addObject(device, namespace, node);

        }
       
            // } else if (node.nodeClassName === NodeClass[NodeClass.Object]) {
            //     namespace.addObject({
            //         organizedBy: addressSpace.rootFolder.objects,
            //         nodeId: node.nodeId,
            //         browseName: node.browseName
            //     });
            // }

        
   
    server.start(() => {
        console.log(`Server is now listening on port ${server.endpoints[0].port}`);
    });
}});